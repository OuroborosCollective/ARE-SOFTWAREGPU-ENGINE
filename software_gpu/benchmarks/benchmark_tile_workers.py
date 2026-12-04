"""Bounded real CPU draw matrix: worker count, tile size and scan/batch ablations.

Generated workloads are stress fixtures, not independently sourced assets. Every
draw uses the existing renderer and all color/depth bytes must agree. Tile loads
are deterministic candidate counts from the real binner, not worker timings or
hardware cache-miss counters. No scheduling policy is changed or auto-promoted.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import subprocess
import sys
import tempfile
import time

import numpy as np

from software_gpu.benchmarks import compare_surface_plans as surface
from software_gpu.benchmarks.compare_tile_backends import FlatShader, make_fixture
from software_gpu.graphics.geometry import prepare_triangles
from software_gpu.graphics.tile_backend import bin_triangles

ROOT = Path(__file__).resolve().parents[2]
SOURCE_PATHS = (
    "software_gpu/benchmarks/benchmark_tile_workers.py",
    "software_gpu/benchmarks/compare_surface_plans.py",
    "software_gpu/benchmarks/compare_tile_backends.py",
    "software_gpu/integrations/aurion/offline_render_worker.py",
    "software_gpu/learning.py",
    *("software_gpu/graphics/" + name for name in (
        "rasterizer.py", "geometry.py", "tile_backend.py", "surface_plan.py",
        "framebuffer.py", "batch_shader.py", "shader.py")),
)
SCENES = ("small-distributed", "large-overdraw", "clustered")


def _sources():
    return {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest()
            for path in SOURCE_PATHS}


def _scene(name):
    count, radius = {"small-distributed": (64, .05), "large-overdraw": (8, .8),
                     "clustered": (64, .05)}[name]
    vertices, faces = make_fixture(count, radius)
    if name == "clustered":
        # Same geometry density compressed into one quadrant, with fixed order.
        for vertex in vertices:
            vertex.position[:2] = vertex.position[:2] * np.float32(.2) + np.float32(.6)
    spec = {"kind": "generated-tile-stress", "generator": name, "seed": 1234,
            "triangles": count, "radius": radius}
    return vertices, faces, spec


def bin_load(vertices, faces, pixels, tile_size, workers):
    """Independent untimed geometry inspection, using the production binner."""
    triangles = prepare_triangles(vertices, faces, FlatShader(), pixels, pixels)
    bins = bin_triangles(triangles, pixels, pixels, tile_size)
    loads = [len(candidates) for _, candidates in bins.tasks]
    # Describes the current round-robin draw_group implementation; not measured
    # worker time, occupancy or scheduling-tail duration.
    groups = [0] * min(workers, len(loads))
    for i, count in enumerate(loads):
        groups[i % len(groups)] += count
    mean = sum(loads) / len(loads) if loads else 0.
    return {"candidate_pairs_per_tile": loads, "candidate_pairs": sum(loads),
            "nonempty_tiles": len(loads), "frame_tiles": math.ceil(pixels / tile_size) ** 2,
            "max_over_mean_nonempty_candidates": max(loads) / mean if mean else 0.,
            "candidate_pairs_per_group": groups,
            "worker_execution_time_measured": False,
            "semantics": "untimed_binning_counts_not_shaded_samples_or_cache_misses"}


def _validate(pixels, workers, tile_sizes, repeats, scenes, max_seconds):
    if (type(pixels) is not int or not 16 <= pixels <= 512
            or type(repeats) is not int or not 1 <= repeats <= 30
            or type(max_seconds) not in (int, float) or not math.isfinite(max_seconds)
            or not 0 < max_seconds <= 3600):
        raise ValueError("TILE_MATRIX_BOUNDS")
    for values, maximum in ((workers, 8), (tile_sizes, 64)):
        if (not isinstance(values, (tuple, list)) or not values or len(values) > 4
                or any(type(value) is not int or not 1 <= value <= maximum for value in values)
                or len(set(values)) != len(values)):
            raise ValueError("TILE_MATRIX_CONFIGURATION")
    if (not isinstance(scenes, (tuple, list)) or not scenes
            or any(name not in SCENES for name in scenes) or len(set(scenes)) != len(scenes)):
        raise ValueError("TILE_MATRIX_SCENE")
    if os.environ.get("ARE_LEARNING_DB") not in (None, "", "off"):
        raise ValueError("TILE_MATRIX_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB")


def run_matrix(*, pixels=64, workers=(1, 2, 4, 8), tile_sizes=(8, 16, 32, 64),
               repeats=15, scenes=SCENES, max_seconds=1200):
    _validate(pixels, workers, tile_sizes, repeats, scenes, max_seconds)
    source_hashes, checkout = _sources(), surface.checkout_identity()
    deadline = time.monotonic() + max_seconds
    rows = []
    for name in scenes:
        vertices, faces, spec = _scene(name)
        reference = None
        for count in workers:
            for tile in tile_sizes:
                row = surface.measure_scene(name, vertices, faces, pixels, count, repeats,
                                            ablation=True, deadline=deadline, spec=spec,
                                            tile_size=tile)
                digests = tuple(row[key] for key in ("image_sha256", "color_sha256", "depth_sha256"))
                if reference is None:
                    reference = digests
                elif digests != reference:
                    raise AssertionError("TILE_MATRIX_CROSS_CONFIGURATION_PARITY")
                row["bin_load"] = bin_load(vertices, faces, pixels, tile, count)
                rows.append(row)
    if source_hashes != _sources() or checkout != surface.checkout_identity():
        raise RuntimeError("TILE_MATRIX_SOURCE_CHANGED_DURING_RUN")
    return {"protocol": "are.tile-worker-matrix.v1", "checkout": checkout,
            "source_paths_sha256": source_hashes, "environment": surface.environment(),
            "python": platform.python_version(), "numpy": np.__version__, "os": platform.platform(),
            "measurement_scope": "full_cpu_draw_excluding_clear_and_asset_io",
            "input_class": "generated_deterministic_stress_fixtures",
            "io_cache_semantics": "no_asset_io_in_measured_draw",
            "warmup_draws_per_mode": 1,
            "configuration_order": "workers_then_tile_size_separate_sessions",
            "cross_configuration_rgba_depth_parity": True,
            "learning_enabled": False,
            "performance_sample_count_sufficient": repeats >= 15,
            "automatic_activation": False, "gpu_parity_established": False,
            "hardware_cache_counters_measured": False, "results": rows}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--pixels", type=int, default=64)
    parser.add_argument("--workers", type=int, nargs="+", default=[1, 2, 4, 8])
    parser.add_argument("--tile-sizes", type=int, nargs="+", default=[8, 16, 32, 64])
    parser.add_argument("--repeats", type=int, default=15)
    parser.add_argument("--scenes", nargs="+", choices=SCENES, default=SCENES)
    parser.add_argument("--max-seconds", type=float, default=1200)
    parser.add_argument("--budget-child", action="store_true", help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    try:
        _validate(args.pixels, args.workers, args.tile_sizes, args.repeats, args.scenes, args.max_seconds)
        if args.repeats < 15:
            raise ValueError("TILE_MATRIX_REPORT_REQUIRES_15_REPEATS")
    except ValueError as exc:
        parser.error(str(exc))
    target = args.output.resolve()
    target.parent.mkdir(parents=True, exist_ok=True)
    if not args.budget_child:
        with tempfile.TemporaryDirectory(prefix=".tile-matrix-", dir=target.parent) as directory:
            temporary = Path(directory) / "result.json"
            command = [sys.executable, "-m", "software_gpu.benchmarks.benchmark_tile_workers",
                       "--budget-child", "--output", str(temporary), "--pixels", str(args.pixels),
                       "--repeats", str(args.repeats), "--max-seconds", str(args.max_seconds),
                       "--workers", *map(str, args.workers), "--tile-sizes", *map(str, args.tile_sizes),
                       "--scenes", *args.scenes]
            try:
                subprocess.run(command, cwd=ROOT, timeout=args.max_seconds, check=True,
                               capture_output=True, text=True)
            except subprocess.TimeoutExpired as exc:
                raise RuntimeError("TILE_MATRIX_DEADLINE") from exc
            except subprocess.CalledProcessError as exc:
                raise RuntimeError("TILE_MATRIX_CHILD_FAILED:" + exc.stderr[-2000:]) from exc
            os.replace(temporary, target)
    else:
        report = run_matrix(pixels=args.pixels, workers=args.workers, tile_sizes=args.tile_sizes,
                            repeats=args.repeats, scenes=args.scenes, max_seconds=args.max_seconds)
        target.write_text(json.dumps(report, sort_keys=True, indent=2, allow_nan=False) + "\n",
                          encoding="utf-8")
    print("TILE_WORKER_MATRIX_OK", str(target))


if __name__ == "__main__":
    main()
