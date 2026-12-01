"""Experimental full-frame / tile reuse for clear-then-draw CPU frames.

A session has a fixed viewport and single worker. Supply ordered (vertices,
faces, shader) tuples. Input arrays must remain stable during render(), as in
SoftwareRasterizer. A returned framebuffer belongs to the caller. Only known
pure vertex-color draws can reuse previous work. Other shaders and active
learning follow the ordinary draw path so their effects remain observable.
"""
from collections import defaultdict
from dataclasses import dataclass, replace

import numpy as np

from software_gpu.graphics.deferred_visibility import validate_deferred_shader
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

    def draw(self, fb):
        left, top = self.x-self.radius, self.y-self.radius
        x0, y0 = max(0, left), max(0, top)
        x1, y1 = min(fb.width, self.x+self.radius+1), min(fb.height, self.y+self.radius+1)
        if x1 <= x0 or y1 <= y0:
            return
        depth = fb.depth_buffer[y0:y1, x0:x1]
        coverage = _DISKS[self.radius][y0-top:y1-top, x0-left:x1-left]
        visible = coverage & (self.depth < depth)
        depth[visible] = self.depth
        fb.color_buffer[y0:y1, x0:x1][visible] = self.rgba


class LayeredFrameRenderer:
    """One previous frame and a bounded preparation cache; use serially."""

    def __init__(self, width, height, tile_size=16):
        if any(type(n) is not int or not 1 <= n <= 1024 for n in (width, height)):
            raise ValueError("frame dimensions must be in [1, 1024]")
        self._renderer = SoftwareRasterizer(Framebuffer(width, height), tile_size=tile_size,
                                            num_threads=1, backend="tiles",
                                            preparation_cache_bytes=8 << 20, preparation_cache_entries=32)
        self._width, self._height = width, height
        self._key = None
        self._tiles = {}
        self._saved = None

    def close(self):
        self._renderer.executor.shutdown(wait=True)

    def _ordinary(self, fb, draws):
        self._renderer.fb = fb
        for vertices, faces, shader in draws:
            self._renderer.draw_mesh(vertices, faces, shader)
        return fb, {"route": "ordinary", "rasterized_tiles": None, "reused_tiles": 0}

    def render(self, draws, color=(20, 25, 35, 255), depth=1.0, *, particles=()):
        """Start from an explicit clear and return a new (framebuffer, counters)."""
        if type(particles) not in (tuple, list) or any(type(p) is not OpaqueParticle for p in particles):
            raise TypeError("particles must be an ordered sequence of opaque disks")
        fb, counters = self._render_meshes(draws, color, depth)
        for particle in particles:
            particle.draw(fb)
        counters["particle_instances"] = len(particles)
        return fb, counters

    def _render_meshes(self, draws, color, depth):
        if type(draws) not in (tuple, list):
            raise TypeError("draws must be an ordered list or tuple")
        color = tuple(color)
        if len(color) != 4 or any(type(c) is not int or not 0 <= c <= 255 for c in color):
            raise ValueError("clear color must be RGBA8")
        depth = np.float32(depth)
        if not np.isfinite(depth) or not 0 <= depth <= 1:
            raise ValueError("clear depth must be finite and in [0, 1]")
        fb = Framebuffer(self._width, self._height)
        fb.clear(*color, depth=depth)
        renderer = self._renderer
        size = renderer.tile_size
        if renderer.local_learner is not None or len(draws) > 64:
            return self._ordinary(fb, draws)
        keys = []
        for vertices, faces, shader in draws:
            try:
                validate_deferred_shader(shader)
            except ValueError:
                return self._ordinary(fb, draws)
            key, _ = input_key(vertices, faces, shader, self._width, self._height, size, None)
            if key is None:
                return self._ordinary(fb, draws)
            keys.append(key)
        clear = color, depth.tobytes()
        frame_key = clear, tuple(keys)
        if frame_key == self._key:
            fb.color_buffer[:] = self._saved[0]
            fb.depth_buffer[:] = self._saved[1]
            return fb, {"route": "frame", "rasterized_tiles": 0, "reused_tiles": len(self._tiles)}

        prepared = []
        signatures = defaultdict(list)
        pairs = 0
        for key, (vertices, faces, shader) in zip(keys, draws):
            packet, receipt = renderer.preparation_cache.prepare(
                vertices, faces, shader, self._width, self._height, size)
            pairs += sum(len(items) for _, items in packet.bins.tasks)
            if receipt["status"] == "bypass" or pairs > 65536:
                return self._ordinary(fb, draws)
            prepared.append((packet, shader))
            for coordinate, _ in packet.bins.tasks:
                signatures[coordinate].append(key)

        previous = self._tiles if self._key is not None and clear == self._key[0] else {}
        dirty = set()
        for coordinate, contributors in signatures.items():
            if contributors != previous.get(coordinate):
                dirty.add(coordinate)
                continue
            ty, tx = coordinate
            tile = (slice(ty*size, (ty+1)*size), slice(tx*size, (tx+1)*size))
            fb.color_buffer[tile] = self._saved[0][tile]
            fb.depth_buffer[tile] = self._saved[1][tile]
        # Tiles vacated by moving or removed geometry already contain the new clear.
        for packet, shader in prepared:
            tasks = tuple(task for task in packet.bins.tasks if task[0] in dirty)
            if tasks and len(tasks) == len(packet.bins.tasks):
                # The full draw can use ARE's existing coverage and batch planner.
                rasterize_tiles(fb, packet.triangles, shader, size, renderer.executor, 1, planned=True)
            elif tasks:
                rasterize_tiles(fb, packet.triangles, shader, size, renderer.executor, 1,
                                prepared_bins=replace(packet.bins, tasks=tasks))

        saved = fb.color_buffer.copy(), fb.depth_buffer.copy()
        self._key, self._tiles, self._saved = frame_key, dict(signatures), saved
        return fb, {"route": "tiles", "rasterized_tiles": len(dirty),
                    "reused_tiles": len(signatures) - len(dirty)}
