#!/usr/bin/env python3
"""Offline WorldForge mesh snapshot analysis; requires separately installed ARE 1.2.89."""
import argparse
from collections import Counter
import hashlib
import json
import math
import os
from pathlib import Path, PurePosixPath
import re
import stat
import tempfile

VERSION = "1.2.89"
LIMIT = 25_000
MAX_BYTES = 16 * 1024 * 1024

def unique(items):
    result = {}
    for key, value in items:
        if key in result:
            raise ValueError("duplicate JSON property")
        result[key] = value
    return result

def nonfinite(value):
    raise ValueError("nonfinite JSON value")

def _file_identity(st):
    reparse = getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400)
    if (not stat.S_ISREG(st.st_mode) or st.st_ino <= 0 or
            getattr(st, "st_file_attributes", 0) & reparse):
        raise ValueError("snapshot must be an identifiable regular nonlinked file")
    return (st.st_dev, st.st_ino, st.st_size, st.st_mtime_ns, st.st_ctime_ns,
            getattr(st, "st_birthtime_ns", None))

def _same_open_identity(by_path, by_fd):
    # Windows 3.12+ may expose birthtime and change-time differently via
    # lstat/fstat. Compare common fields here and each whole view afterwards.
    if os.name == "nt" and by_path[5] is not None and by_fd[5] is not None:
        return by_path[:4] == by_fd[:4] and by_path[5] == by_fd[5]
    return by_path == by_fd

def load_snapshot(path):
    if not path.is_absolute():
        raise ValueError("snapshot must be an absolute regular file")
    before = _file_identity(path.lstat())
    if before[2] > MAX_BYTES:
        raise ValueError("snapshot too large")
    flags = (os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) |
             getattr(os, "O_NONBLOCK", 0) | getattr(os, "O_BINARY", 0))
    fd = os.open(path, flags)
    try:
        opened = _file_identity(os.fstat(fd))
        if not _same_open_identity(before, opened) or _file_identity(path.lstat()) != before:
            raise ValueError("snapshot changed before reading")
        with os.fdopen(fd, "rb", closefd=False) as f:
            raw = f.read(MAX_BYTES + 1)
        if (len(raw) != before[2] or _file_identity(os.fstat(fd)) != opened or
                _file_identity(path.lstat()) != before):
            raise ValueError("snapshot changed during reading")
    finally:
        os.close(fd)
    if len(raw) > MAX_BYTES:
        raise ValueError("snapshot too large")
    doc = json.loads(raw, object_pairs_hook=unique, parse_constant=nonfinite)
    if not isinstance(doc, dict) or set(doc) != {"schema","asset","assetPath","assetGuid","vertices","triangles"}:
        raise ValueError("invalid snapshot fields")
    if doc["schema"] != "worldforge.unity-mesh.v1":
        raise ValueError("invalid mesh schema")
    asset, path_name, guid = doc["asset"], doc["assetPath"], doc["assetGuid"]
    if not all(isinstance(s, str) for s in (asset, path_name, guid)):
        raise ValueError("invalid asset identity")
    p = PurePosixPath(path_name)
    if (len(path_name) > 1024 or len(asset) > 255 or
        p.is_absolute() or not p.parts or p.parts[0] != "Assets" or
        ".." in p.parts or str(p) != path_name or "\\" in path_name or
        any(ord(c) < 32 for c in path_name) or
        p.name != asset or p.suffix.lower() != ".fbx" or
        re.fullmatch(r"[a-f0-9]{32}", guid) is None):
        raise ValueError("invalid FBX identity")
    vertices, triangles = doc["vertices"], doc["triangles"]
    if (not isinstance(vertices, list) or not 3 <= len(vertices) <= LIMIT or
        not isinstance(triangles, list) or not 1 <= len(triangles) <= LIMIT):
        raise ValueError("mesh budget exceeded or empty")
    for v in vertices:
        if not isinstance(v, list) or len(v) != 3 or any(
            type(x) not in (int,float) or not -1e9 <= x <= 1e9 or not math.isfinite(x) for x in v):
            raise ValueError("invalid vertex")
    for t in triangles:
        if not isinstance(t, list) or len(t) != 3 or any(
            type(i) is not int or not 0 <= i < len(vertices) for i in t):
            raise ValueError("invalid triangle")
    return doc, hashlib.sha256(raw).hexdigest()

def analyze(doc, digest, cells):
    import numpy as np
    import software_gpu
    from software_gpu.integrations.worldforge import iter_geometry_tiles, _analyze_affine_ring_layers
    if software_gpu.__version__ != VERSION:
        raise ValueError("unsupported installed ARE version: " + software_gpu.__version__)
    if type(cells) is not int or not 1 <= cells <= 64:
        raise ValueError("cells must be 1..64")
    points = np.asarray(doc["vertices"], dtype=np.float64)
    faces = np.asarray(doc["triangles"], dtype=np.int32)
    layered = _analyze_affine_ring_layers(points)
    tiles, reconstructed = [], Counter()
    seen = set()
    for tile in iter_geometry_tiles(points, faces, cells):
        coord = tuple(tile["tile"])
        ids, local = tile["vertex_ids"], tile["faces"]
        if (len(coord) != 3 or any(not 0 <= i < cells for i in coord) or
            coord in seen or local.ndim != 2 or local.shape[1] != 3 or
            len(local) != tile["triangles"] or not len(local) or
            np.any(local < 0) or np.any(local >= len(ids)) or
            np.any(ids < 0) or np.any(ids >= len(points)) or
            len(np.unique(ids)) != len(ids) or
            not np.array_equal(tile["points"], points[ids])):
            raise ValueError("engine tile invariant failed")
        seen.add(coord)
        reconstructed.update(tuple(map(int, row)) for row in ids[local])
        tiles.append({"tile":list(coord), "vertices":len(ids), "triangles":len(local),
                      "ringFastPath":bool(tile["ring_fast_path"])})
    if reconstructed != Counter(tuple(map(int, row)) for row in faces):
        raise ValueError("engine tiles did not preserve source faces")
    return {"schema":"worldforge.fbx-analysis.v1","asset":doc["asset"],
            "assetPath":doc["assetPath"],"assetGuid":doc["assetGuid"],
            "sourceSha256":digest,"engineVersion":VERSION,
            "ringDetected":bool(layered["ring_detected"] or any(t["ringFastPath"] for t in tiles)),
            "mirrorSymmetric":bool(layered["mirror_symmetric"]),
            "layerCount":int(layered["layer_count"]),
            "layerRingFlags":list(map(bool, layered["layer_ring_flags"])),
            "remapStrategy":"automatic","tiles":tiles,"sourceVertices":len(points),
            "sourceTriangles":len(faces),"gridCells":cells,"tileCount":len(tiles),
            "triangleCount":sum(t["triangles"] for t in tiles),
            "bounds":{"min":points.min(axis=0).tolist(),"max":points.max(axis=0).tolist()},
            "analyticalOnly":True}

def publish_fresh(path, result):
    if not path.is_absolute() or not path.parent.is_dir():
        raise ValueError("output must be absolute in an existing directory")
    if os.path.lexists(path):
        raise FileExistsError("output already exists")
    raw = (json.dumps(result, sort_keys=True, separators=(",", ":"), allow_nan=False) + "\n").encode()
    fd, tmp = tempfile.mkstemp(prefix=".wf-analysis-", suffix=".tmp", dir=path.parent)
    try:
        with os.fdopen(fd,"wb") as stream:
            stream.write(raw)
            stream.flush()
            os.fsync(stream.fileno())
        # Atomic exclusive publication: never replace an existing file or symlink.
        os.link(tmp, path)
    finally:
        os.unlink(tmp)

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mesh", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--cells", default=16, type=int)
    args = parser.parse_args()
    if not 1 <= args.cells <= 64:
        parser.error("cells must be 1..64")
    try:
        if os.path.lexists(args.output):
            raise FileExistsError("output already exists")
        doc, digest = load_snapshot(args.mesh)
        publish_fresh(args.output, analyze(doc, digest, args.cells))
    except (ValueError, OSError, ImportError, OverflowError, TypeError) as exc:
        parser.exit(2, f"WorldForge analysis refused: {exc}\n")

if __name__ == "__main__":
    main()
