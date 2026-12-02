"""Measure full frame delivery, including clear, key checks and output ownership."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import platform
import statistics
import subprocess
import time

import numpy as np

from software_gpu.graphics.batch_shader import VertexColorShader
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.graphics.shader import Vertex
from software_gpu.research.layered_frame import LayeredFrameRenderer, OpaqueParticle


def quad(x, y, radius, z, tint):
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    vertices = [Vertex(np.array((x + dx*radius, y + dy*radius, z, 1), dtype=np.float32),
                       color=np.array((tint, .36 + .1*dx, .57 + .13*dy), dtype=np.float32))
                for dx, dy in corners]
    return vertices, [(0, 1, 2), (0, 2, 3)], VertexColorShader()


def scene(frame, mode):
    offset = .019*frame if mode == "camera" else 0
    background = [quad(x+offset, y, .21, .5, .15+.07*i)
                  for i, x in enumerate((-.75, -.25, .25, .75))
                  for y in (-.75, -.25, .25, .75)]
    moving = -.72 + (.083*frame if mode == "moving" else 0)
    return background + [quad(moving+offset, .15, .12, -.3, .92)]


def reference_particle(fb, p):
    """Independent disk equation evaluated on the visible bounding rectangle."""
    x0, y0 = max(0, p.x-p.radius), max(0, p.y-p.radius)
    x1, y1 = min(fb.width, p.x+p.radius+1), min(fb.height, p.y+p.radius+1)
    if x0 >= x1 or y0 >= y1:
        return
    y, x = np.ogrid[y0:y1, x0:x1]
    depth = fb.depth_buffer[y0:y1, x0:x1]
    visible = ((x-p.x)**2 + (y-p.y)**2 <= p.radius**2) & (p.depth < depth)
    depth[visible] = p.depth
    fb.color_buffer[y0:y1, x0:x1][visible] = p.rgba


def compare(size=64, repeats=15):
    root = Path(__file__).resolve().parents[2]
    base = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if not 1 <= size <= 1024 or not 1 <= repeats <= 100:
        raise ValueError("invalid benchmark dimensions or repetitions")
    if os.environ.get("ARE_LEARNING_DB"):
        raise ValueError("run in a session without an active learning database")
    report = {"revision": base, "numpy": np.__version__, "python": platform.python_version(),
              "host": platform.platform(), "width": size, "height": size, "workers": 1,
              "frames_per_case": repeats, "cases": {}, "sources_sha256": {}}
    for path in ("research/layered_frame.py", "benchmarks/compare_layered_frames.py",
                 "graphics/preparation_cache.py", "graphics/rasterizer.py", "graphics/tile_backend.py",
                 "graphics/surface_plan.py", "graphics/geometry.py", "graphics/deferred_visibility.py",
                 "graphics/framebuffer.py", "graphics/batch_shader.py"):
        report["sources_sha256"][path] = hashlib.sha256((root/"software_gpu"/path).read_bytes()).hexdigest()
    for mode in ("static", "moving", "camera", "particles"):
        layered = LayeredFrameRenderer(size, size)
        refs = {name: SoftwareRasterizer(Framebuffer(size, size), tile_size=16, num_threads=1,
                                         backend=name, preparation_cache_bytes=8 << 20,
                                         preparation_cache_entries=32)
                for name in ("tiles", "tiles-plan")}
        rows = []
        try:
            for index in range(repeats+1):
                draws = scene(index, mode)
                particles = ([OpaqueParticle((i*19+3*index) % size, (i*13+2*index) % size,
                                             1+i%6, ((index*17+i)%256, 92, 178, 255),
                                             .05 + .1*(i%9)) for i in range(24)]
                             if mode == "particles" else [])
                results, times = {}, {}
                # Rotate variant order across frames, retaining each session's own prior state.
                order = ("layered", "tiles", "tiles-plan")
                for name in order[index % 3:] + order[:index % 3]:
                    start = time.perf_counter_ns()
                    if name == "layered":
                        fb, counters = layered.render(draws, particles=particles)
                    else:
                        fb = Framebuffer(size, size)
                        fb.clear()
                        renderer = refs[name]
                        renderer.fb = fb
                        for draw in draws:
                            renderer.draw_mesh(*draw)
                        for particle in particles:
                            reference_particle(fb, particle)
                    times[name] = (time.perf_counter_ns() - start) / 1e6
                    results[name] = fb.color_buffer.tobytes(), fb.depth_buffer.tobytes()
                if not results["tiles"] == results["tiles-plan"] == results["layered"]:
                    raise AssertionError(f"frame mismatch in {mode} at {index}")
                rgba, depth = results["tiles"]
                rows.append(dict(index=index, milliseconds=times, counters=counters,
                                 rgba_sha256=hashlib.sha256(rgba).hexdigest(),
                                 depth_sha256=hashlib.sha256(depth).hexdigest()))
        finally:
            layered.close()
            for renderer in refs.values():
                renderer.executor.shutdown(wait=True)
        report["cases"][mode] = {"cold": rows[0], "frames": rows[1:],
                                 "median_ms": {name: statistics.median(
                                     row["milliseconds"][name] for row in rows[1:]) for name in order}}
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--size", type=int, default=64)
    parser.add_argument("--repeats", type=int, default=15)
    args = parser.parse_args()
    args.output.write_text(json.dumps(compare(args.size, args.repeats), indent=2, allow_nan=False)+"\n")
