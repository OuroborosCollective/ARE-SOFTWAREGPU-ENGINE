"""Experimental full-frame / tile reuse for clear-then-draw CPU frames.

A session has a fixed viewport and single worker. Supply ordered (vertices,
faces, shader) tuples. Input arrays must remain stable during render(), as in
SoftwareRasterizer. A returned framebuffer belongs to the caller. Only known
pure vertex-color draws can reuse previous work. Active local learning probes
one private, equivalent setting at a time. Stateful draws execute once.
"""
from collections import defaultdict
from dataclasses import dataclass, replace
from functools import lru_cache
import hashlib
from time import perf_counter_ns

import numpy as np

from software_gpu.learning import affinity_size, bucket, implementation_id, scope_key
from software_gpu.refinement import CoordinateRefiner
from software_gpu.graphics.plan_refinement import PLAN_LEVELS, plan_for, pure_color, source_id
from software_gpu.graphics.surface_plan import BATCH_FIRST_POLICY, DEFAULT_PLAN_POLICY
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.preparation_cache import input_key
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.graphics.tile_backend import rasterize_tiles


def _disk_coverage(radius):
    axis = np.arange(-radius, radius+1, dtype=np.int16)
    squared = axis * axis
    mask = squared[:, None] + squared[None, :] <= radius * radius
    mask.flags.writeable = False
    return mask


# Integer pixel-center coverage is independent of position, color and depth.
_DISKS = tuple(_disk_coverage(r) for r in range(33))


@dataclass(frozen=True)
class OpaqueParticle:
    """Screen-space disk, integer center/radius, constant RGBA8 and Float32 depth."""
    x: int
    y: int
    radius: int
    rgba: tuple
    depth: float

    def __post_init__(self):
        if (any(type(n) is not int for n in (self.x, self.y, self.radius))
                or not 0 <= self.radius < len(_DISKS)):
            raise ValueError("particle requires integer coordinates and radius in [0, 32]")
        if (type(self.rgba) is not tuple or len(self.rgba) != 4 or self.rgba[3] != 255
                or any(type(c) is not int or not 0 <= c <= 255 for c in self.rgba)):
            raise ValueError("particle must have opaque RGBA8 color")
        if not np.isfinite(self.depth) or not 0 <= self.depth <= 1:
            raise ValueError("particle depth must be finite and in [0, 1]")
        object.__setattr__(self, "depth", np.float32(self.depth))

    def draw(self, fb, *, packed=False):
        left, top = self.x-self.radius, self.y-self.radius
        x0, y0 = max(0, left), max(0, top)
        x1, y1 = min(fb.width, self.x+self.radius+1), min(fb.height, self.y+self.radius+1)
        if x1 <= x0 or y1 <= y0:
            return
        depth = fb.depth_buffer[y0:y1, x0:x1]
        coverage = _DISKS[self.radius][y0-top:y1-top, x0-left:x1-left]
        visible = coverage & (self.depth < depth)
        depth[visible] = self.depth
        color = fb.color_buffer[y0:y1, x0:x1]
        if packed:
            color.view(np.uint32)[..., 0][visible] = np.frombuffer(bytes(self.rgba), np.uint32)[0]
        else:
            color[visible] = self.rgba


@lru_cache(maxsize=1)
def _implementation():
    return source_id() + implementation_id(__file__)


@lru_cache(maxsize=256)
def _scope(width, height, size, route, axes, cold, triangles, draws, dirty, reused, particles, radius, affinity):
    # Affinity participates in the memoization key even when the OS changes it
    # between serial requests on the same renderer.
    return scope_key(stage="layered-frame", implementation=_implementation(), numpy=np.__version__,
                     width=width, height=height, tile=size, route=route, axes=axes, cold=cold,
                     triangles=triangles, draws=draws, dirty=dirty, reused=reused, particles=particles,
                     radius=radius, affinity=affinity)


def _copy_tiles(target, saved, clean, size, span):
    index = 0
    while index < len(clean):
        y, first = clean[index]
        end = first + 1
        index += 1
        while end - first < span and index < len(clean) and clean[index] == (y, end):
            end += 1
            index += 1
        region = (slice(y*size, (y+1)*size), slice(first*size, end*size))
        target.color_buffer[region] = saved.color_buffer[region]
        target.depth_buffer[region] = saved.depth_buffer[region]


@lru_cache(maxsize=8)
def _partial_policy(batch_min_samples):
    return replace(BATCH_FIRST_POLICY, draw_min_bbox_samples_per_triangle=0, batch_min_samples=batch_min_samples)


def _batch_subset(bins, policy):
    # Planner counters must describe only the selected tile/triangle pairs.
    # BATCH_FIRST_POLICY bypasses corner scans for every admissible rectangle.
    area = pairs = 0
    size = bins.tile_size
    for (ty, tx), candidates in bins.tasks:
        left, top = tx*size, ty*size
        pairs += len(candidates)
        for _, x0, x1, y0, y1 in candidates:
            width = min(left+size-1, x1) - max(left, x0) + 1
            height = min(top+size-1, y1) - max(top, y0) + 1
            area += width * height
    return replace(bins, scan_min_samples=policy.scan_min_samples, bbox_samples=area,
                   binned_pairs=pairs, small_pairs=pairs)


def _fingerprint(result):
    # A particle can hide a wrong mesh pixel now and expose it next frame.
    # Compare both the presented buffers and the reusable pre-particle state.
    image, mesh = result
    digest = hashlib.sha256()
    for fb in (image, mesh):
        digest.update(memoryview(fb.color_buffer))
        digest.update(memoryview(fb.depth_buffer))
    return digest.hexdigest()


class LayeredFrameRenderer:
    """One previous frame and a bounded preparation cache; use serially."""

    def __init__(self, width, height, tile_size=16):
        if any(type(n) is not int or not 1 <= n <= 1024 for n in (width, height)):
            raise ValueError("frame dimensions must be in [1, 1024]")
        self._renderer = SoftwareRasterizer(Framebuffer(width, height), tile_size=tile_size,
                                            num_threads=1, backend="tiles",
                                            preparation_cache_bytes=8 << 20, preparation_cache_entries=32)
        learner = self._renderer.local_learner
        self._tuner = CoordinateRefiner(learner) if learner is not None else None
        self._width, self._height = width, height
        self._key = None
        self._tiles = {}
        self._saved = None

    def close(self):
        if self._tuner is not None:
            self._tuner.close()
        self._renderer.executor.shutdown(wait=True)

    def _cleared(self, color, depth):
        fb = Framebuffer(self._width, self._height)
        fb.clear(*color, depth=depth)
        return fb

    def _ordinary(self, draws, color, depth, particles):
        fb = self._cleared(color, depth)
        self._renderer.fb = fb
        for vertices, faces, shader in draws:
            self._renderer.draw_mesh(vertices, faces, shader)
        for particle in particles:
            particle.draw(fb)
        return fb, {"route": "ordinary", "rasterized_tiles": None, "reused_tiles": 0,
                    "particle_instances": len(particles)}

    def _prepare_changes(self, draws, keys, clear, size):
        clean, jobs, dirty = [], [], set()
        prepared = []
        signatures = defaultdict(list)
        pairs = 0
        for key, (vertices, faces, shader) in zip(keys, draws):
            packet, receipt = self._renderer.preparation_cache.prepare(
                vertices, faces, shader, self._width, self._height, size)
            pairs += sum(len(items) for _, items in packet.bins.tasks)
            if receipt["status"] == "bypass" or pairs > 65536:
                return None
            prepared.append((packet, shader))
            for coordinate, _ in packet.bins.tasks:
                signatures[coordinate].append(key)
        previous = self._tiles if self._key is not None and clear == self._key[0] else {}
        for coordinate, contributors in signatures.items():
            if contributors == previous.get(coordinate):
                clean.append(coordinate)
            else:
                dirty.add(coordinate)
        clean.sort()
        for packet, shader in prepared:
            tasks = tuple(task for task in packet.bins.tasks if task[0] in dirty)
            if tasks:
                whole = len(tasks) == len(packet.bins.tasks)
                jobs.append((packet, shader, None if whole else replace(packet.bins, tasks=tasks)))
        return signatures, dirty, clean, jobs

    def render(self, draws, color=(20, 25, 35, 255), depth=1.0, *, particles=()):
        """Start from an explicit clear and return a new (framebuffer, counters)."""
        started = perf_counter_ns() if self._tuner is not None else 0
        if type(particles) not in (tuple, list) or any(type(p) is not OpaqueParticle for p in particles):
            raise TypeError("particles must be an ordered sequence of opaque disks")
        if type(draws) not in (tuple, list):
            raise TypeError("draws must be an ordered list or tuple")
        color = tuple(color)
        if len(color) != 4 or any(type(c) is not int or not 0 <= c <= 255 for c in color):
            raise ValueError("clear color must be RGBA8")
        depth = np.float32(depth)
        if not np.isfinite(depth) or not 0 <= depth <= 1:
            raise ValueError("clear depth must be finite and in [0, 1]")
        size = self._renderer.tile_size
        if len(draws) > 64:
            return self._ordinary(draws, color, depth, particles)
        keys = []
        for vertices, faces, shader in draws:
            if not pure_color(shader):
                return self._ordinary(draws, color, depth, particles)
            key, _ = input_key(vertices, faces, shader, self._width, self._height, size, None)
            if key is None:
                return self._ordinary(draws, color, depth, particles)
            keys.append(key)
        clear = color, depth.tobytes()
        frame_key = clear, tuple(keys)
        hit = frame_key == self._key
        if hit:
            signatures, dirty, clean, jobs = self._tiles, set(), [], []
        else:
            changes = self._prepare_changes(draws, keys, clear, size)
            if changes is None:
                return self._ordinary(draws, color, depth, particles)
            signatures, dirty, clean, jobs = changes

        def execute(settings):
            saved = self._saved
            if hit and settings.get("direct_copy"):
                image = saved.copy()
            else:
                image = self._cleared(color, depth)
                if hit:
                    np.copyto(image.color_buffer, saved.color_buffer)
                    np.copyto(image.depth_buffer, saved.depth_buffer)
                else:
                    _copy_tiles(image, saved, clean, size, settings.get("copy_span", 1))
                    thresholds = {k: settings[k] for k in PLAN_LEVELS if k in settings}
                    policy = plan_for(**thresholds) if thresholds else DEFAULT_PLAN_POLICY
                    for packet, shader, subset in jobs:
                        planned = subset is None
                        job_policy = policy
                        if subset is not None and settings.get("partial_batch"):
                            job_policy = _partial_policy(policy.batch_min_samples)
                            subset = _batch_subset(subset, job_policy)
                            planned = True
                        rasterize_tiles(image, packet.triangles, shader, size, self._renderer.executor, 1,
                                        planned=planned, plan_policy=job_policy, prepared_bins=subset)
                    saved = image.copy()
            packed = bool(settings.get("packed_disks"))
            for particle in particles:
                particle.draw(image, packed=packed)
            return image, saved

        reused = len(self._tiles) if hit else len(clean)
        route = "frame" if hit else "tiles"
        counters = dict(route=route, rasterized_tiles=len(dirty), reused_tiles=reused,
                        particle_instances=len(particles))
        levels = {}
        if self._tuner is not None:
            prepared_at = perf_counter_ns()
            if hit:
                levels["direct_copy"] = (0, 1)
            if any(subset is not None for _, _, subset in jobs):
                levels["partial_batch"] = (0, 1)
                levels["batch_min_samples"] = PLAN_LEVELS["batch_min_samples"]
            if len(clean) > 1:
                levels["copy_span"] = (1, 2, 3, 4, 8)
            if any(subset is None for _, _, subset in jobs):
                levels.update(PLAN_LEVELS)
            if particles:
                levels["packed_disks"] = (0, 1)
        if levels:
            defaults = {k: getattr(DEFAULT_PLAN_POLICY, k, 1 if k == "copy_span" else 0) for k in levels}
            scope = _scope(self._width, self._height, size, route, tuple(levels), self._key is None,
                           bucket(sum(len(p.triangles) for p, _, _ in jobs)), bucket(len(draws)),
                           bucket(len(dirty)), bucket(reused), bucket(len(particles)),
                           bucket(max((p.radius for p in particles), default=0)), affinity_size())
            result, counters["refinement"] = self._tuner.run(
                scope, defaults, levels, execute, _fingerprint, timing=(started, prepared_at))
        else:
            result = execute({})
        image, saved = result
        if not hit:
            self._key, self._tiles, self._saved = frame_key, dict(signatures), saved
        return image, counters
