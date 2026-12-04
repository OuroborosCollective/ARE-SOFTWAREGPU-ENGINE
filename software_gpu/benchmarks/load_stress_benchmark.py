"""CPU load observations with separate GEMM and complete-draw measurements.

Generated spheres exercise the renderer; they are not imported asset evidence.
The v2 report retains raw timings and replay hashes. Kernel calls are never
reported as frames, and unrelated compute/render rates are not combined into a
score. Cache state is uncontrolled; these are warm, in-process measurements.
"""

import hashlib
import json
import math
import os
from pathlib import Path
import platform
import statistics
import time

import numpy as np

from software_gpu.core.device import VirtualGPU
from software_gpu.core.vps_governor import VPSHardwareGovernor
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.shader import Vertex, BlinnPhongShader, Matrix4
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.compute.kernels import VectorizedGPUKernels
from software_gpu.core.output import output_file
from software_gpu.benchmarks.compare_surface_plans import checkout_identity, environment


MAX_MESH_VERTICES = 65_536
ROOT = Path(__file__).resolve().parents[2]
SOURCE_PATHS = (
    "software_gpu/benchmarks/load_stress_benchmark.py",
    "software_gpu/benchmarks/compare_surface_plans.py",
    "software_gpu/learning.py",
    *("software_gpu/core/" + name for name in (
        "device.py", "memory.py", "types.py", "vps_governor.py", "output.py")),
    *("software_gpu/compute/" + name for name in (
        "kernels.py", "compiler.py", "executor.py")),
    *("software_gpu/graphics/" + name for name in (
        "framebuffer.py", "shader.py", "rasterizer.py", "geometry.py",
        "tile_backend.py", "surface_plan.py", "batch_shader.py")),
)


def _sources():
    return {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
            for path in SOURCE_PATHS}


def generate_stress_mesh(rings: int, sectors: int) -> tuple:
    """Generate a unit UV sphere, including seam and polar-band duplicates.

    The two polar bands each contain one zero-area triangle per sector; these
    intentional UV-sphere degeneracies are included in the submitted face count.
    Interior faces are nondegenerate. Bound inputs before constructing objects.
    """
    if (type(rings) is not int or type(sectors) is not int
            or rings < 2 or sectors < 3
            or (rings + 1) * (sectors + 1) > MAX_MESH_VERTICES):
        raise ValueError("STRESS_MESH_DIMENSIONS")
    vertices = []
    indices = []
    for r in range(rings + 1):
        theta = math.pi * r / rings
        y = math.cos(theta)
        radius = 0.0 if r in (0, rings) else math.sin(theta)
        for s in range(sectors + 1):
            phi = 2.0 * math.pi * (s % sectors) / sectors
            x = radius * math.sin(phi)
            z = radius * math.cos(phi)
            vertices.append(Vertex(
                position=np.array([x, y, z], dtype=np.float32),
                normal=np.array([x, y, z], dtype=np.float32),
                color=np.array([0.3, 0.6, 0.9], dtype=np.float32),
            ))
    for r in range(rings):
        for s in range(sectors):
            first = r * (sectors + 1) + s
            second = first + sectors + 1
            indices.append((first, second, first + 1))
            indices.append((second, second + 1, first + 1))
    return vertices, indices


def _check_repeats(repeats):
    if type(repeats) is not int or not 15 <= repeats <= 1000:
        raise ValueError("STRESS_REPEATS")


def _statistics(values):
    ordered = sorted(values)
    if not ordered or not all(math.isfinite(x) and x > 0 for x in ordered):
        raise ValueError("STRESS_TIMING_INVALID")
    def percentile(q):
        position = (len(ordered) - 1) * q
        lo, hi = math.floor(position), math.ceil(position)
        return ordered[lo] + (ordered[hi] - ordered[lo]) * (position - lo)
    median = statistics.median(ordered)
    return {"n": len(values), "median": median, "p95": percentile(.95),
            "iqr": percentile(.75) - percentile(.25),
            "mad": statistics.median(abs(x - median) for x in values)}


def measure_compute_stage(device, size, *, repeats=15, seed=991):
    """Time the real CPU GEMM kernel only; allocations and replay checks excluded."""
    _check_repeats(repeats)
    if type(size) is not int or not 1 <= size <= 1024:
        raise ValueError("STRESS_MATRIX_SIZE")
    if type(seed) is not int or not 0 <= seed < 2**64:
        raise ValueError("STRESS_SEED")
    rng = np.random.default_rng(seed)
    a, b = [rng.standard_normal((size, size)).astype(np.float32) for _ in range(2)]
    allocations = []
    samples = []
    try:
        allocations.append(device.memory.to_device(a))
        allocations.append(device.memory.to_device(b))
        allocations.append(device.memory.allocate((size, size), dtype=np.float32))
        d_a, d_b, d_c = allocations
        VectorizedGPUKernels.gemm_parallel(d_a, d_b, d_c)
        expected = d_c.raw_buffer.tobytes()
        if not np.isfinite(d_c.raw_buffer).all():
            raise AssertionError("STRESS_COMPUTE_NONFINITE")
        for _ in range(repeats):
            start = time.perf_counter_ns()
            VectorizedGPUKernels.gemm_parallel(d_a, d_b, d_c)
            samples.append((time.perf_counter_ns() - start) / 1e6)
            if d_c.raw_buffer.tobytes() != expected:
                raise AssertionError("STRESS_COMPUTE_REPLAY_CHANGED")
    finally:
        for allocation in allocations:
            device.memory.free(allocation)
    stats = _statistics(samples)
    seconds = stats["median"] / 1000
    return {"scope": "cpu_gemm_kernel_only", "matrix_size": size, "seed": seed,
            "samples_ms": samples, "statistics_ms": stats,
            "calls_per_second_from_median": 1 / seconds,
            "gflops_from_median": 2.0 * size**3 / seconds / 1e9,
            "input_sha256": hashlib.sha256(a.tobytes() + b.tobytes()).hexdigest(),
            "output_sha256": hashlib.sha256(expected).hexdigest(),
            "replay_byte_identical": True, "warmup_calls": 1}


def measure_graphics_stage(rings, sectors, *, pixels=(200, 150), workers=1, repeats=15):
    """Time framebuffer clear plus a complete CPU draw, with full replay checks.

    Mesh generation, shader/renderer construction and buffer hashing are outside
    the timer. Import, display presentation and scene lifecycle are not measured.
    Active learning is rejected before drawing or recording benchmark samples.
    """
    _check_repeats(repeats)
    if (not isinstance(pixels, (tuple, list)) or len(pixels) != 2
            or any(type(x) is not int or not 8 <= x <= 512 for x in pixels)):
        raise ValueError("STRESS_FRAME_SIZE")
    if type(workers) is not int or not 1 <= workers <= 64:
        raise ValueError("STRESS_WORKERS")
    if os.environ.get("ARE_LEARNING_DB") not in (None, "", "off"):
        # Reject explicit stores before the constructor can create/open one.
        raise ValueError("STRESS_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB")
    vertices, faces = generate_stress_mesh(rings, sectors)
    width, height = pixels
    fb = Framebuffer(width, height)
    model = Matrix4.rotation_y(np.radians(30.0))
    view = Matrix4.look_at(np.array([0., 0., 3.], dtype=np.float32),
                          np.array([0., 0., 0.], dtype=np.float32),
                          np.array([0., 1., 0.], dtype=np.float32))
    projection = Matrix4.perspective(np.radians(50.0), width / height, 0.1, 10.0)
    shader = BlinnPhongShader(model, view, projection)
    renderer = SoftwareRasterizer(fb, num_threads=workers, backend="tiles", tile_size=32)
    def draw():
        fb.clear(0, 0, 0, 255, depth=1.0)
        renderer.draw_mesh(vertices, faces, shader)
    samples = []
    try:
        # An unset setting can still activate an existing default database.
        if renderer.local_learner is not None:
            raise ValueError("STRESS_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB")
        draw()
        rgba, depth = fb.color_buffer.tobytes(), fb.depth_buffer.tobytes()
        for _ in range(repeats):
            start = time.perf_counter_ns()
            draw()
            samples.append((time.perf_counter_ns() - start) / 1e6)
            if fb.color_buffer.tobytes() != rgba or fb.depth_buffer.tobytes() != depth:
                raise AssertionError("STRESS_RGBA_DEPTH_REPLAY_CHANGED")
        written = int(np.count_nonzero(fb.depth_buffer < 1.0))
        if not written:
            raise AssertionError("STRESS_FRAME_EMPTY")
    finally:
        renderer.executor.shutdown(wait=True)
    stats = _statistics(samples)
    mesh_bytes = b"".join(np.asarray([getattr(v, field) for v in vertices], dtype="<f4").tobytes()
                          for field in ("position", "normal", "color"))
    mesh_bytes += np.asarray(faces, dtype="<u4").tobytes()
    return {"scope": "cpu_framebuffer_clear_and_complete_draw", "rings": rings,
            "sectors": sectors, "triangles": len(faces), "pixels": list(pixels),
            "polar_degenerate_triangles": 2 * sectors, "workers": workers,
            "backend": "tiles", "tile_size": 32, "learning_enabled": False,
            "samples_ms": samples, "statistics_ms": stats,
            "draws_per_second_from_median": 1000 / stats["median"],
            "input_sha256": hashlib.sha256(mesh_bytes).hexdigest(),
            "rgba8_sha256": hashlib.sha256(rgba).hexdigest(),
            "depth_float32_sha256": hashlib.sha256(depth).hexdigest(),
            "written_pixels": written, "replay_byte_identical": True,
            "warmup_draws": 1, "asset_import_measured": False,
            "presentation_measured": False}


def run_load_stress_benchmark(*, repeats=15, seed=991):
    """Preserve the CLI entry point, emitting the explicitly versioned v2 report."""
    _check_repeats(repeats)
    source_hashes, checkout = _sources(), checkout_identity()
    device = VirtualGPU.get_current_device()
    governor = VPSHardwareGovernor().get_status_report()
    workers = min(64, max(1, governor["recommended_safe_workers"]))
    print("CPU load observations: GEMM kernel and complete framebuffer draw")
    compute = [measure_compute_stage(device, size, repeats=repeats, seed=seed)
               for size in (64, 128, 256, 512, 768, 1024)]
    graphics = [measure_graphics_stage(rings, rings, workers=workers, repeats=repeats)
                for rings in (4, 8, 14, 20)]
    for row in compute:
        print(f"GEMM {row['matrix_size']}x{row['matrix_size']}: "
              f"{row['statistics_ms']['median']:.3f} ms, "
              f"{row['gflops_from_median']:.3f} GFLOP/s")
    for row in graphics:
        print(f"Complete draw, {row['triangles']} submitted triangles: "
              f"{row['statistics_ms']['median']:.3f} ms")
    if source_hashes != _sources() or checkout != checkout_identity():
        raise RuntimeError("STRESS_SOURCE_CHANGED_DURING_RUN")
    report = {
        "protocol": "are.cpu-load-stress.v2", "repeats": repeats, "seed": seed,
        "hardware": governor, "python": platform.python_version(), "numpy": np.__version__,
        "checkout": checkout, "environment": environment(),
        "source_paths_sha256": source_hashes,
        "benchmark_source_sha256": source_hashes["software_gpu/benchmarks/load_stress_benchmark.py"],
        "compute_stages": compute, "graphics_stages": graphics,
        "cache_semantics": "warm_process_after_one_warmup_hardware_caches_uncontrolled",
        "asset_class": "generated_sphere_and_seeded_matrices_not_independent_assets",
        "combined_score_reported": False, "gpu_parity_established": False,
        "independent_replay_performed": False,
        "note": "v2 removes the historical mixed score and compute FPS. "
                "These observations do not compare two implementations or establish a speedup.",
    }
    with open(output_file("benchmark_load_curve_report.json"), "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2, allow_nan=False)
        handle.write("\n")
    return report


if __name__ == "__main__":
    run_load_stress_benchmark()
