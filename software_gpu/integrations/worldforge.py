"""Read completed World Forge GLB exports and compare static geometry silhouettes on CPU."""
import argparse
import hashlib
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from threading import Lock
from time import perf_counter_ns

import numpy as np

from software_gpu import __version__
from software_gpu.graphics.batch_shader import VertexColorShader
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.graphics.shader import Vertex
from software_gpu.integrations.aurion.offline_lod_worker import (
    AccessorCountLimitReview, load_worldforge_glb, MAX_GLB_BYTES,
)

_MANUAL_REVIEW_REASONS = frozenset({
    "STATIC_GEOMETRY_REVIEW_REQUIRED", "MESH_TOO_LARGE",
    "SCENE_COMPLEXITY_LIMIT", "NO_SUPPORTED_TRIANGLE_GEOMETRY",
    "ACCESSOR_COUNT_LIMIT",
})


def receipt(job):
    path = job / "receipt.json"
    if not re.fullmatch("[0-9a-f]{64}", job.name) or job.is_symlink() or path.is_symlink() or path.stat().st_size > 2**22:
        raise ValueError("Invalid World Forge receipt path")
    raw = path.read_bytes()
    record = json.loads(raw)
    if record["schema"] != "worldforge.blender-export.v1" or record["jobId"] != job.name:
        raise ValueError("World Forge receipt identity mismatch")
    model, = [f for f in record["files"] if f["path"] == "model.glb"]
    if not re.fullmatch("[0-9a-f]{64}", model["sha256"]) or type(model["size"]) is not int:
        raise ValueError("Invalid GLB receipt fields")
    return hashlib.sha256(raw).hexdigest(), model


def _source_identity(info):
    return {"device": info.st_dev, "inode": info.st_ino, "size": info.st_size,
            "mtimeNs": info.st_mtime_ns, "ctimeNs": info.st_ctime_ns}


def _read_small_json(path):
    try:
        if path.is_symlink() or not path.is_file() or path.stat().st_size > 64 * 1024:
            return None
        value = json.loads(path.read_text("utf-8"))
    except (OSError, UnicodeError, ValueError):
        return None
    return value if isinstance(value, dict) else None


def _budget_cache_paths(output, job, digest, content_sha256):
    index = output / ".admission-index" / job.name / __version__ / f"{digest}.json"
    content = (output / ".admissions" / __version__ / "GLB_REVIEW_SIZE_LIMIT"
               / f"{content_sha256}.json")
    return index, content


def _valid_budget_content_cache(path, source_sha256, size):
    content = _read_small_json(path)
    return bool(content
                and content.get("schema") == "are.worldforge.admission-cache.v1"
                and content.get("engineVersion") == __version__
                and content.get("reason") == "GLB_REVIEW_SIZE_LIMIT"
                and content.get("contentSha256") == source_sha256
                and content.get("status") == "not-admitted"
                and content.get("observedBytes") == size
                and content.get("maxReviewBytes") == MAX_GLB_BYTES
                and content.get("geometryReviewed") is False)


def _write_budget_index(output, job, digest, source_sha256, source_identity):
    index_path, _ = _budget_cache_paths(output, job, digest, source_sha256)
    _write_json_atomically(index_path, {
        "schema": "are.worldforge.admission-index.v1", "engineVersion": __version__,
        "jobId": job.name, "receiptSha256": digest,
        "reason": "GLB_REVIEW_SIZE_LIMIT", "contentSha256": source_sha256,
        "sourceMetadata": source_identity,
    })


def _has_cached_budget_refusal(output, job, digest, model, source_identity):
    index_path = output / ".admission-index" / job.name / __version__ / f"{digest}.json"
    index = _read_small_json(index_path)
    if (not index or index.get("schema") != "are.worldforge.admission-index.v1"
            or index.get("engineVersion") != __version__ or index.get("jobId") != job.name
            or index.get("receiptSha256") != digest or index.get("reason") != "GLB_REVIEW_SIZE_LIMIT"
            or index.get("sourceMetadata") != source_identity
            or index.get("contentSha256") != model["sha256"]):
        return False
    _, content_path = _budget_cache_paths(output, job, digest, index["contentSha256"])
    return _valid_budget_content_cache(content_path, index["contentSha256"], source_identity["size"])


def _write_json_atomically(path, record):
    path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as temporary:
        staged = Path(temporary) / path.name
        staged.write_text(json.dumps(record, sort_keys=True) + "\n", encoding="utf-8")
        staged.replace(path)


def _cache_budget_refusal(output, error):
    _, content_path = _budget_cache_paths(
        output, error.job, error.receipt_sha256, error.source_sha256)
    _write_json_atomically(content_path, {
        "schema": "are.worldforge.admission-cache.v1", "engineVersion": __version__,
        "reason": str(error), "contentSha256": error.source_sha256,
        "observedBytes": error.size, "maxReviewBytes": MAX_GLB_BYTES,
        "status": "not-admitted", "geometryReviewed": False,
    })
    _write_budget_index(output, error.job, error.receipt_sha256,
                        error.source_sha256, error.source_identity)


class WorldForgeBudgetRefusal(ValueError):
    """Verified content is over budget, but no geometry review was performed."""
    def __init__(self, job, digest, model, size, source_sha256, source_identity):
        super().__init__("GLB_REVIEW_SIZE_LIMIT")
        self.job = job
        self.receipt_sha256 = digest
        self.size = size
        self.source_sha256 = source_sha256
        self.source_identity = source_identity
        self.diagnostic = {
            "schema": "are.worldforge.admission.v1", "engineVersion": __version__,
            "jobId": job.name, "receiptSha256": digest,
            "declaredModelSha256": model["sha256"], "observedBytes": size,
            "maxReviewBytes": MAX_GLB_BYTES, "status": "not-admitted",
            "reason": str(self), "manualReviewRequired": True,
            "sourceHashVerified": True, "sourceSha256": source_sha256,
            "geometryReviewed": False,
        }


def _check_review_source(job, digest, model, output=None):
    """Verify source identity; reuse a budget refusal only while its source is unchanged."""
    source = job / "model.glb"
    if source.is_symlink() or not source.is_file():
        raise ValueError("SOURCE_FILE_MISSING_OR_LINK")
    info = source.stat()
    size = info.st_size
    if size != model["size"]:
        raise ValueError("SOURCE_SIZE_MISMATCH")
    if size > MAX_GLB_BYTES:
        source_identity = _source_identity(info)
        if output is not None and _has_cached_budget_refusal(output, job, digest, model, source_identity):
            return True
        state = hashlib.sha256()
        with source.open("rb") as stream:
            for part in iter(lambda: stream.read(1024 * 1024), b""):
                state.update(part)
        source_sha256 = state.hexdigest()
        if source.is_symlink() or _source_identity(source.stat()) != source_identity:
            raise ValueError("SOURCE_CHANGED_DURING_HASH")
        if source_sha256 != model["sha256"]:
            raise ValueError("SOURCE_SHA256_MISMATCH")
        if output is not None:
            _, content_path = _budget_cache_paths(output, job, digest, source_sha256)
            if _valid_budget_content_cache(content_path, source_sha256, size):
                # A different receipt or refreshed metadata index for identical
                # bytes must not emit the same versioned refusal again.
                _write_budget_index(output, job, digest, source_sha256, source_identity)
                return True
        raise WorldForgeBudgetRefusal(job, digest, model, size, source_sha256, source_identity)
    return False


def cluster(points, faces, cells):
    grid = np.floor((points - points.min(axis=0)) * cells / np.ptp(points, axis=0).max())
    _, index, counts = np.unique(grid.astype(np.int32), axis=0, return_inverse=True, return_counts=True)
    index = index.reshape(-1)
    centers = np.stack([np.bincount(index, weights=column) / counts for column in points.T], axis=1)
    mapped = index[faces]
    valid = ((mapped[:, 0] != mapped[:, 1]) & (mapped[:, 0] != mapped[:, 2]) & (mapped[:, 1] != mapped[:, 2]))
    mapped = mapped[valid]
    _, keep = np.unique(np.sort(mapped, axis=1), axis=0, return_index=True)
    return centers, mapped[np.sort(keep)]


_MAX_BATCH_TRIANGLES = 4096
_MAX_BATCH_VERTICES = 8192
_REMAP_CALIBRATION = None
_REMAP_CALIBRATION_LOCK = Lock()
_RING_MIN_POINTS = 6
_RING_MIN_GROUPS = 2
_RING_RADIUS_TOLERANCE = 0.02


def _dense_remap(global_faces, vertex_ids, source_vertex_count):
    remap = np.full(source_vertex_count, -1, dtype=np.int64)
    remap[vertex_ids] = np.arange(len(vertex_ids), dtype=np.int64)
    return remap[global_faces].astype(np.int32, copy=False)


def _searchsorted_remap(global_faces, vertex_ids):
    return np.searchsorted(vertex_ids, global_faces).astype(np.int32, copy=False)


def _is_concentric_ring_cloud(points, tolerance=_RING_RADIUS_TOLERANCE):
    """Return whether XY points contain separated circular or affine rings."""
    points = np.asarray(points)
    if (points.ndim != 2 or points.shape[1] < 2
            or len(points) < _RING_MIN_POINTS
            or not np.isfinite(points[:, :2]).all()):
        return False
    xy = points[:, :2].astype(np.float64, copy=False)
    center = xy.mean(axis=0)
    centered = xy - center
    covariance = centered.T @ centered / len(centered)
    eigenvalues, eigenvectors = np.linalg.eigh(covariance)
    largest = float(eigenvalues[-1])
    if (not np.isfinite(largest) or largest <= 0
            or not np.isfinite(eigenvalues).all()):
        return False
    # Whitening removes rotation, anisotropic scale, and XY shear from an
    # affine image of concentric circles. Reject near-line point sets rather
    # than amplifying numerical noise through the inverse square root.
    if eigenvalues[0] <= largest * 1e-8:
        return False
    normalized = centered @ eigenvectors
    normalized /= np.sqrt(eigenvalues)
    radii = np.linalg.norm(normalized, axis=1)
    span = float(radii.max() - radii.min())
    if not np.isfinite(span) or span <= 0:
        return False
    radii.sort()
    threshold = max(span * float(tolerance), np.finfo(np.float32).eps)
    boundaries = np.flatnonzero(np.diff(radii) > threshold) + 1
    counts = np.diff(np.concatenate(([0], boundaries, [len(radii)])))
    populated_groups = int(np.count_nonzero(counts >= 3))
    return populated_groups >= _RING_MIN_GROUPS


def _is_affine_ring_slice(points, tolerance=_RING_RADIUS_TOLERANCE):
    """Return whether a 2D slice is one affine image of a single ring."""
    points = np.asarray(points)
    if (points.ndim != 2 or points.shape[1] != 2
            or len(points) < _RING_MIN_POINTS
            or not np.isfinite(points).all()):
        return False
    centered = points.astype(np.float64, copy=False) - points.mean(axis=0)
    covariance = centered.T @ centered / len(centered)
    eigenvalues, eigenvectors = np.linalg.eigh(covariance)
    largest = float(eigenvalues[-1])
    if (not np.isfinite(eigenvalues).all() or largest <= 0
            or eigenvalues[0] <= largest * 1e-8):
        return False
    normalized = centered @ eigenvectors
    normalized /= np.sqrt(eigenvalues)
    radii = np.linalg.norm(normalized, axis=1)
    median = float(np.median(radii))
    return bool(np.isfinite(median) and median > 0
                and (radii.max() - radii.min())
                <= median * max(4.0 * float(tolerance), 1e-6))


def _analyze_affine_ring_layers(points, tolerance=_RING_RADIUS_TOLERANCE):
    """Analyze ring groups in affine principal-axis slices.

    Each slice is analyzed in its two-dimensional principal plane.  The
    reverse slice sequence is compared with the forward sequence and a
    reflected reconstruction is returned for callers that need the canonical
    orientation.
    """
    points = np.asarray(points)
    result = {
        "ring_detected": False,
        "mirror_symmetric": False,
        "layer_count": 0,
        "layer_ring_flags": (),
        "reconstructed": None,
    }
    if (points.ndim != 2 or points.shape[1] != 3
            or len(points) < _RING_MIN_POINTS * _RING_MIN_GROUPS
            or not np.isfinite(points).all()):
        return result
    points64 = points.astype(np.float64, copy=False)
    center = points64.mean(axis=0)
    centered = points64 - center
    covariance = centered.T @ centered / len(centered)
    eigenvalues, eigenvectors = np.linalg.eigh(covariance)
    if (not np.isfinite(eigenvalues).all()
            or eigenvalues[-1] <= 0
            or eigenvalues[0] <= eigenvalues[-1] * 1e-8):
        return result
    principal = centered @ eigenvectors
    layer_axis = principal[:, 0]
    span = float(layer_axis.max() - layer_axis.min())
    if not np.isfinite(span) or span <= 0:
        return result
    order = np.argsort(layer_axis, kind="stable")
    sorted_axis = layer_axis[order]
    threshold = max(span * float(tolerance), np.finfo(np.float64).eps)
    boundaries = np.flatnonzero(np.diff(sorted_axis) > threshold) + 1
    groups = np.split(order, boundaries)
    groups = [group for group in groups if len(group) >= _RING_MIN_POINTS]
    if len(groups) < _RING_MIN_GROUPS:
        return result
    flags = []
    layer_centers = []
    for group in groups:
        flags.append(_is_affine_ring_slice(principal[group, 1:], tolerance))
        layer_centers.append(float(layer_axis[group].mean()))
    layer_centers = np.asarray(layer_centers)
    mirror_scale = max(span, np.finfo(np.float64).eps)
    mirror_symmetric = (
        flags == flags[::-1]
        and np.allclose(layer_centers, -layer_centers[::-1],
                        rtol=0.0, atol=mirror_scale * float(tolerance)))
    reflected = principal.copy()
    reflected[:, 0] *= -1.0
    reconstructed = reflected @ eigenvectors.T + center
    result.update(
        ring_detected=bool(all(flags)),
        mirror_symmetric=bool(mirror_symmetric),
        layer_count=len(groups),
        layer_ring_flags=tuple(bool(flag) for flag in flags),
        reconstructed=reconstructed.astype(points.dtype, copy=False),
    )
    return result


def _calibrate_remap_costs():
    """Measure bounded representative remaps once for the current process."""
    samples = []
    for source_count, local_count, triangles in (
            (10_000, 512, 256), (100_000, 2_048, 1_024),
            (100_000, 8_192, 4_096)):
        vertex_ids = np.linspace(
            0, source_count - 1, local_count, dtype=np.int32)
        global_faces = np.resize(
            vertex_ids, triangles * 3).reshape(triangles, 3)
        dense_work = source_count + local_count
        search_work = global_faces.size * (1.0 + np.log2(local_count))
        dense_times = []
        search_times = []
        for _ in range(3):
            start = perf_counter_ns()
            _dense_remap(global_faces, vertex_ids, source_count)
            dense_times.append(perf_counter_ns() - start)
            start = perf_counter_ns()
            _searchsorted_remap(global_faces, vertex_ids)
            search_times.append(perf_counter_ns() - start)
        samples.append((
            float(np.median(dense_times)) / dense_work,
            float(np.median(search_times)) / search_work))
    dense_factor, search_factor = np.median(np.asarray(samples), axis=0)
    return float(dense_factor), float(search_factor)


def _remap_tile_faces(global_faces, vertex_ids, source_vertex_count,
                      ring_hint=False):
    """Map global tile faces with the cheaper bounded strategy."""
    global _REMAP_CALIBRATION
    if _REMAP_CALIBRATION is None:
        with _REMAP_CALIBRATION_LOCK:
            if _REMAP_CALIBRATION is None:
                _REMAP_CALIBRATION = _calibrate_remap_costs()
    if ring_hint:
        return "searchsorted", _searchsorted_remap(global_faces, vertex_ids)
    index_count = global_faces.size
    dense_work = source_vertex_count + len(vertex_ids)
    search_work = index_count * (1.0 + np.log2(max(2, len(vertex_ids))))
    dense_factor, search_factor = _REMAP_CALIBRATION
    if search_work * search_factor < dense_work * dense_factor:
        return "searchsorted", _searchsorted_remap(global_faces, vertex_ids)
    return "dense", _dense_remap(global_faces, vertex_ids, source_vertex_count)


def iter_geometry_tiles(points, faces, cells=16):
    """Yield deterministic, locally indexed tiles from decoded geometry."""
    points = np.asarray(points)
    faces = np.asarray(faces)
    if points.ndim != 2 or points.shape[1] != 3 or not np.isfinite(points).all():
        raise ValueError("GEOMETRY_POINTS_INVALID")
    if (faces.ndim != 2 or faces.shape[1] != 3
            or not np.issubdtype(faces.dtype, np.integer)):
        raise ValueError("GEOMETRY_FACES_INVALID")
    if type(cells) is not int or not 1 <= cells <= 256:
        raise ValueError("GEOMETRY_TILE_GRID_INVALID")
    if (not len(points) or not len(faces) or np.any(faces < 0)
            or np.max(faces) >= len(points)):
        raise ValueError("GEOMETRY_FACES_INVALID")
    minimum = points.min(axis=0).astype(np.float64)
    maximum = points.max(axis=0).astype(np.float64)
    scale = float(np.max(maximum - minimum))
    if not np.isfinite(scale) or scale <= 0:
        raise ValueError("GEOMETRY_BOUNDS_INVALID")
    normalized = (points.astype(np.float64) - minimum) / scale
    coords = np.floor(normalized[faces].mean(axis=1) * cells).astype(np.int32)
    coords = np.clip(coords, 0, cells - 1)
    order = np.lexsort((faces[:, 2], faces[:, 1], faces[:, 0],
                        coords[:, 2], coords[:, 1], coords[:, 0]))
    ordered_faces = faces[order].astype(np.int32, copy=False)
    ordered_coords = coords[order]
    bounds = {"min": minimum.tolist(), "max": maximum.tolist(), "scale": scale}
    layered = (_analyze_affine_ring_layers(points) if cells == 1 else None)
    global_ring_hint = cells == 1 and (
        _is_concentric_ring_cloud(points)
        or (layered is not None and layered["ring_detected"]
            and layered["mirror_symmetric"]))
    start = 0
    while start < len(ordered_faces):
        coord = tuple(int(value) for value in ordered_coords[start])
        end = start + 1
        while end < len(ordered_faces) and tuple(ordered_coords[end]) == coord:
            end += 1
        global_faces = ordered_faces[start:end]
        vertex_ids = np.unique(global_faces.reshape(-1))
        _, local_faces = _remap_tile_faces(
            global_faces, vertex_ids, len(points), ring_hint=global_ring_hint)
        yield {
            "tile": coord,
            "bounds": bounds,
            "vertex_ids": vertex_ids.astype(np.int32),
            "points": points[vertex_ids].copy(),
            "faces": local_faces.astype(np.int32, copy=False),
            "triangles": len(global_faces),
            "ring_fast_path": global_ring_hint,
        }
        start = end


def _batch_tile_meshes(tiles, max_triangles=_MAX_BATCH_TRIANGLES,
                       max_vertices=_MAX_BATCH_VERTICES):
    """Combine ordered local tiles into bounded, globally indexed mesh batches."""
    if (type(max_triangles) is not int or max_triangles < 1
            or type(max_vertices) is not int or max_vertices < 3):
        raise ValueError("GEOMETRY_BATCH_BUDGET_INVALID")
    batch_points = []
    batch_faces = []
    vertex_count = triangle_count = 0

    def flush():
        nonlocal batch_points, batch_faces, vertex_count, triangle_count
        if not triangle_count:
            return None
        points = np.concatenate(batch_points, axis=0).astype(np.float32, copy=False)
        faces = np.concatenate(batch_faces, axis=0).astype(np.int32, copy=False)
        batch_points, batch_faces = [], []
        vertex_count = triangle_count = 0
        return points, faces

    for tile in tiles:
        if not isinstance(tile, dict):
            raise ValueError("GEOMETRY_TILE_INVALID")
        points = np.asarray(tile.get("points"))
        faces = np.asarray(tile.get("faces"))
        if (points.ndim != 2 or points.shape[1] != 3
                or faces.ndim != 2 or faces.shape[1] != 3
                or not np.issubdtype(faces.dtype, np.integer)
                or not np.isfinite(points).all()):
            raise ValueError("GEOMETRY_TILE_INVALID")
        if not len(faces):
            continue
        if (np.any(faces < 0) or np.max(faces) >= len(points)
                or len(faces) > max_triangles or len(points) > max_vertices):
            raise ValueError("GEOMETRY_TILE_BUDGET_EXCEEDED")
        if (triangle_count + len(faces) > max_triangles
                or vertex_count + len(points) > max_vertices):
            result = flush()
            if result is not None:
                yield result
        batch_points.append(points.astype(np.float32, copy=False))
        batch_faces.append(faces.astype(np.int32, copy=False) + vertex_count)
        vertex_count += len(points)
        triangle_count += len(faces)
    result = flush()
    if result is not None:
        yield result


def draw(points, faces, basis, pixels, image):
    clip = points @ basis.T
    a, b, c = (clip[faces[:, j], :2] for j in range(3))
    ab, ac = b-a, c-a
    flip = ab[:, 0]*ac[:, 1] < ab[:, 1]*ac[:, 0]
    oriented = faces.copy()
    oriented[flip] = oriented[flip][:, [0, 2, 1]]
    fb = Framebuffer(pixels, pixels)
    raster = SoftwareRasterizer(fb, num_threads=1)
    try:
        fb.clear(20, 24, 32, 255, depth=1.0)
        raster.draw_mesh([Vertex(v) for v in clip], oriented.tolist(), VertexColorShader())
        fb.save_bmp(str(image))
        return fb.depth_buffer < 1.0
    finally:
        raster.executor.shutdown(wait=True)


def draw_tiles(tiles, basis, pixels, image,
               max_triangles=_MAX_BATCH_TRIANGLES,
               max_vertices=_MAX_BATCH_VERTICES):
    """Render ordered local tiles through bounded batches on one framebuffer."""
    fb = Framebuffer(pixels, pixels)
    raster = SoftwareRasterizer(fb, num_threads=1)
    rendered = False
    try:
        fb.clear(20, 24, 32, 255, depth=1.0)
        batches = _batch_tile_meshes(
            tiles, max_triangles=max_triangles, max_vertices=max_vertices)
        for points, faces in batches:
            clip = points @ basis.T
            a, b, c = (clip[faces[:, j], :2] for j in range(3))
            ab, ac = b - a, c - a
            flip = ab[:, 0] * ac[:, 1] < ab[:, 1] * ac[:, 0]
            if np.any(flip):
                oriented = faces.copy()
                oriented[flip] = oriented[flip][:, [0, 2, 1]]
            else:
                oriented = faces
            raster.draw_mesh([Vertex(v) for v in clip], oriented.tolist(),
                             VertexColorShader())
            rendered = True
        if not rendered:
            raise ValueError("GEOMETRY_TILES_EMPTY")
        fb.save_bmp(str(image))
        return fb.depth_buffer < 1.0
    finally:
        raster.executor.shutdown(wait=True)


def compare(points, faces, output):
    center = (points.max(axis=0) + points.min(axis=0)) * .5
    radius = np.linalg.norm(points - center, axis=1).max()
    if not np.isfinite(radius) or radius <= 0:
        raise ValueError("Geometry has no finite extent")
    points = (points - center) * (.92 / radius)
    levels = [(points, faces), cluster(points, faces, 24), cluster(points, faces, 12)]
    levels_info = [{"level": i, "triangles": len(f), "views": []} for i, (_, f) in enumerate(levels)]
    for view, angle in (("front", .20), ("side", 1.22)):
        ca, sa = np.cos(angle), np.sin(angle)
        cp, sp = np.cos(.22), np.sin(.22)
        basis = np.array([[ca, 0, -sa], [-sa*sp, cp, -ca*sp], [sa*cp, sp, ca*cp]])
        reference = None
        for i, (vertices, triangles) in enumerate(levels):
            name = f"{view}-lod{i}.bmp"
            mask = draw(vertices, triangles, basis, 96, output / name)
            if i == 0:
                if not mask.any():
                    raise ValueError("Original silhouette empty for " + view)
                reference = mask
            union = int((reference | mask).sum())
            levels_info[i]["views"].append({"name": view, "pixels": 96, "image": name,
                "sha256": hashlib.sha256((output / name).read_bytes()).hexdigest(),
                "coveredPixels": int(mask.sum()), "silhouetteIoU": float((reference & mask).sum() / union)})
    candidates = [row for row in levels_info[1:] if 0 < row["triangles"] < len(faces)
                  and min(v["silhouetteIoU"] for v in row["views"]) >= .98]
    return {"levels": levels_info, "recommendedPreviewLevel": min(candidates, key=lambda r: r["triangles"])["level"]
            if candidates else 0, "method": "Static vertex clustering, two 96px orthographic silhouettes, IoU >= 0.98"}


def _verified_cached_review(final, job, digest, model):
    """A cached report is never authority without current source and output hashes."""
    # Cached reviews are an admission surface too. Never hash or bless a
    # source beyond the same 8 MiB GLB2 limit required by a fresh import.
    if type(model.get("size")) is not int or not 32 <= model["size"] <= MAX_GLB_BYTES:
        raise ValueError("GLB_REVIEW_SIZE_LIMIT")
    source = job / "model.glb"
    if source.is_symlink() or not source.is_file():
        raise ValueError("SOURCE_FILE_MISSING_OR_LINK")
    if source.stat().st_size != model["size"]:
        raise ValueError("SOURCE_SIZE_MISMATCH")
    state = hashlib.sha256()
    with source.open("rb") as stream:
        for part in iter(lambda: stream.read(1024 * 1024), b""):
            state.update(part)
    if state.hexdigest() != model["sha256"]:
        raise ValueError("SOURCE_SHA256_MISMATCH")
    report_path = final / "report.json"
    if report_path.is_symlink() or not report_path.is_file() or report_path.stat().st_size > (1 << 18):
        raise ValueError("WORLD_FORGE_CACHE_INVALID")
    try:
        report = json.loads(report_path.read_text("utf-8"))
    except (UnicodeError, ValueError) as exc:
        raise ValueError("WORLD_FORGE_CACHE_INVALID") from exc
    if (not isinstance(report, dict) or
            report.get("schema") != "are.worldforge.geometry-review.v1" or
            report.get("engineVersion") != __version__ or
            report.get("jobId") != job.name or
            report.get("receiptSha256") != digest or
            report.get("modelSha256") != model["sha256"]):
        raise ValueError("WORLD_FORGE_CACHE_INVALID")
    if report.get("status") == "reviewed":
        levels = report.get("levels")
        if not isinstance(levels, list) or len(levels) != 3:
            raise ValueError("WORLD_FORGE_CACHE_INVALID")
        for i, level in enumerate(levels):
            if not isinstance(level, dict) or level.get("level") != i:
                raise ValueError("WORLD_FORGE_CACHE_INVALID")
            views = level.get("views")
            if not isinstance(views, list) or len(views) != 2:
                raise ValueError("WORLD_FORGE_CACHE_INVALID")
            for kind, view in zip(("front", "side"), views):
                expected_name = f"{kind}-lod{i}.bmp"
                if not isinstance(view, dict) or view.get("image") != expected_name or view.get("name") != kind:
                    raise ValueError("WORLD_FORGE_CACHE_INVALID")
                image = final / expected_name
                # The producer renders only 96x96 BMPs. A tampered cache must
                # not allocate unbounded memory during integrity readback.
                if (image.is_symlink() or not image.is_file() or
                        not 0 < image.stat().st_size <= 128 * 1024):
                    raise ValueError("WORLD_FORGE_CACHE_INVALID")
                image_sha = hashlib.sha256()
                with image.open("rb") as stream:
                    for part in iter(lambda: stream.read(64 * 1024), b""):
                        image_sha.update(part)
                if image_sha.hexdigest() != view.get("sha256"):
                    raise ValueError("WORLD_FORGE_CACHE_INVALID")
    elif report.get("status") == "manual-review":
        reason = report.get("reason")
        if type(reason) is not str or reason not in _MANUAL_REVIEW_REASONS:
            raise ValueError("WORLD_FORGE_CACHE_INVALID")
        if reason == "ACCESSOR_COUNT_LIMIT":
            try:
                load_worldforge_glb(source, model)
            except AccessorCountLimitReview:
                pass
            except ValueError as exc:
                raise ValueError("WORLD_FORGE_CACHE_INVALID") from exc
            else:
                raise ValueError("WORLD_FORGE_CACHE_INVALID")
    else:
        raise ValueError("WORLD_FORGE_CACHE_INVALID")
    return final


def review(job, destination):
    digest, model = receipt(job)
    _check_review_source(job, digest, model)
    # Version and receipt address each independent report. The producer keeps sole ownership of results/.
    destination = destination / job.name / __version__
    destination.mkdir(parents=True, exist_ok=True)
    final = destination / digest
    if (final / "report.json").is_file():
        return _verified_cached_review(final, job, digest, model)
    with TemporaryDirectory(dir=destination) as temp:
        out = Path(temp) / "review"
        out.mkdir()
        report = {"schema": "are.worldforge.geometry-review.v1", "engineVersion": __version__,
                  "jobId": job.name, "receiptSha256": digest, "modelSha256": model["sha256"]}
        try:
            points, faces, _ = load_worldforge_glb(job / "model.glb", model)
            report.update(compare(points, faces, out), status="reviewed")
        except AccessorCountLimitReview as exc:
            report.update(status="manual-review", reason=str(exc))
        except ValueError as exc:
            # Only structurally valid but unsupported/over-budget static
            # geometry may be marked manual-review. Corrupt or ambiguous
            # containers, source hashes, accessors and external URIs fail closed.
            manual_reasons = {"STATIC_GEOMETRY_REVIEW_REQUIRED", "MESH_TOO_LARGE",
                              "SCENE_COMPLEXITY_LIMIT",
                              "NO_SUPPORTED_TRIANGLE_GEOMETRY"}
            if str(exc) not in manual_reasons:
                raise
            report.update(status="manual-review", reason=str(exc))
        (out / "report.json").write_text(json.dumps(report, indent=2, allow_nan=False) + "\n", encoding="utf-8")
        try:
            out.rename(final)
        except OSError:
            if not (final / "report.json").is_file():
                raise
            # Concurrent producers must never promote an unverified cache.
            return _verified_cached_review(final, job, digest, model)
    return final


def scan(results, output, limit):
    failures = []
    processed = 0
    for job in sorted(results.iterdir(), key=lambda p: p.stat().st_mtime_ns, reverse=True):
        if not re.fullmatch("[a-f0-9]{64}", job.name) or not (job / "receipt.json").is_file():
            continue
        try:
            digest, model = receipt(job)
            if _check_review_source(job, digest, model, output):
                continue
            cached = output / job.name / __version__ / digest
            if (cached / "report.json").is_file():
                # Cache skips may not silently hide a changed source or
                # tampered six-view preview from the incremental scanner.
                _verified_cached_review(cached, job, digest, model)
                continue
            print(review(job, output), flush=True)
            processed += 1
        except WorldForgeBudgetRefusal as error:
            # One verified content hash/reason/version record suppresses repeat
            # diagnostics while file identity is unchanged; no review slot is used.
            _cache_budget_refusal(output, error)
            print(json.dumps(error.diagnostic, sort_keys=True), flush=True)
        except (ValueError, OSError, KeyError) as error:
            failures.append(f"{job.name}: {error}")
        if processed >= limit:
            break
    if failures:
        raise ValueError("\n".join(failures))


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--version", action="version", version=__version__)
    parser.add_argument("action", choices=["review", "scan"])
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--limit", type=int, default=2)
    args = parser.parse_args(argv)
    if args.limit < 1:
        parser.error("--limit must be positive")
    if args.action == "review":
        try:
            print(review(args.source, args.output))
        except WorldForgeBudgetRefusal as error:
            print(json.dumps(error.diagnostic, sort_keys=True))
    else:
        scan(args.source, args.output, args.limit)


if __name__ == "__main__":
    main()
