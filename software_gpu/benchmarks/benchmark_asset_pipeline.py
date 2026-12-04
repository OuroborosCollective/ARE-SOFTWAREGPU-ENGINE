"""Measure actual GLB import -> AREMDL -> checked native rendering invocations.

Each invocation launches a fresh C++ process. The existing native harness also
runs a serial reference, three warmups and one measured baseline/candidate pair.
Consequently its complete wall time is NOT single-frame latency. Native warm
frame timings are reported separately. The Python controller is reused and the
filesystem page cache is uncontrolled; no cold-I/O claim or cache eviction occurs.
"""
from __future__ import annotations

import argparse
import gc
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import re
import tempfile
import time

import numpy as np

from software_gpu.benchmarks.compare_surface_plans import checkout_identity, environment
from software_gpu.benchmarks.profile_glb_import_stages import rss_status, stat
from software_gpu.research.model_probe import (
    MAX_BYTES, SOURCES, build_model_probe, load_asset, run_model, write_scene,
)

ROOT = Path(__file__).resolve().parents[2]
SOURCE_PATHS = (
    "software_gpu/benchmarks/benchmark_asset_pipeline.py",
    "software_gpu/benchmarks/compare_surface_plans.py",
    "software_gpu/benchmarks/profile_glb_import_stages.py",
    "software_gpu/research/model_probe.py",
    "software_gpu/research/model_material_import.py",
    "software_gpu/research/native_symbolic.py",
    "software_gpu/research/bio_workrooms.py",
    *("native/symbolic/" + name for name in SOURCES),
)
WALL_FIELDS = ("import", "encode", "native_process_and_decode", "readback",
               "checked_pipeline", "release_gc", "cycle_with_release")
NATIVE_FIELDS = ("baseline_total_ms", "candidate_total_ms",
                 "baseline_geometry_ms", "candidate_geometry_ms",
                 "baseline_render_ms", "candidate_render_ms")


def _require(ok, message):
    if not ok:
        raise ValueError(message)


def validate_options(*, repeats, pixels, workers, tile_size, sample_time,
                     clip_index, render_profile, asset_class, max_seconds,
                     grid_segments=None):
    for value, lower, upper in ((repeats, 15, 30), (pixels, 2, 512), (workers, 1, 8),
                                (tile_size, 16, 64), (max_seconds, 1, 3600)):
        _require(type(value) is int and lower <= value <= upper,
                 "ASSET_BENCHMARK_OPTIONS")
    _require(type(sample_time) in (float, int) and math.isfinite(sample_time)
             and 0 <= sample_time <= 3600, "ASSET_BENCHMARK_SAMPLE_TIME")
    _require(clip_index is None or (type(clip_index) is int and 0 <= clip_index < 64),
             "ASSET_BENCHMARK_CLIP_INDEX")
    _require(render_profile in ("diagnostic", "pbr"), "ASSET_BENCHMARK_PROFILE")
    _require(asset_class in ("supplied_glb", "generated_glb_fixture"),
             "ASSET_BENCHMARK_SOURCE_CLASS")
    _require(grid_segments is None or
             (asset_class == "generated_glb_fixture" and type(grid_segments) is int
              and 1 <= grid_segments <= 256), "ASSET_BENCHMARK_GRID_SEGMENTS")


def verify_source(path, entry):
    """Verify pinned regular-file bytes before running a benchmark, bounded by size."""
    path = Path(path)
    _require(path.suffix.lower() == ".glb", "ASSET_BENCHMARK_GLB_ONLY")
    _require(isinstance(entry, dict) and type(entry.get("bytes")) is int
             and 32 <= entry["bytes"] <= MAX_BYTES
             and isinstance(entry.get("sha256"), str)
             and re.fullmatch(r"[0-9a-f]{64}", entry["sha256"]) is not None,
             "ASSET_BENCHMARK_SOURCE_IDENTITY")
    _require(not path.is_symlink() and path.is_file()
             and path.stat().st_size == entry["bytes"], "ASSET_BENCHMARK_SOURCE_SIZE")
    digest, count = hashlib.sha256(), 0
    with path.open("rb") as source:
        while chunk := source.read(min(1 << 20, entry["bytes"] + 1 - count)):
            count += len(chunk)
            _require(count <= entry["bytes"], "ASSET_BENCHMARK_SOURCE_SIZE")
            digest.update(chunk)
    _require(count == entry["bytes"] and digest.hexdigest() == entry["sha256"],
             "ASSET_BENCHMARK_SOURCE_HASH")


def _source_hashes(generated):
    paths = list(SOURCE_PATHS)
    if generated:
        paths.extend(("software_gpu/tests/fixtures/glb_resource_fixture.py",
                      "software_gpu/tests/test_single_origin_glb_stress.py"))
    return {path: hashlib.sha256((ROOT / path).read_bytes()).hexdigest() for path in paths}


def _buffer_bytes(result):
    return {key: result[key].tobytes() for key in ("frames", "resolved", "depth")}


def _digests(buffers):
    return {key + "_sha256": hashlib.sha256(value).hexdigest()
            for key, value in buffers.items()}


def benchmark_asset(path, entry, work_dir, *, repeats=15, pixels=64, workers=1,
                    tile_size=32, sample_time=0., clip_index=None,
                    render_profile="diagnostic", asset_class="supplied_glb",
                    max_seconds=600, grid_segments=None):
    """Run 15+ complete invocations with real import, native draws and replay.

    Native compilation is outside the trial timings. The overall budget is
    checked between bounded import/encode stages; each native subprocess has a
    hard timeout from the remaining budget. This is not host resource isolation.
    """
    validate_options(repeats=repeats, pixels=pixels, workers=workers, tile_size=tile_size,
                     sample_time=sample_time, clip_index=clip_index,
                     render_profile=render_profile, asset_class=asset_class,
                     max_seconds=max_seconds, grid_segments=grid_segments)
    path, work_dir = Path(path), Path(work_dir)
    verify_source(path, entry)
    _require(not work_dir.is_symlink() and
             (not work_dir.exists() or (work_dir.is_dir() and not any(work_dir.iterdir()))),
             "ASSET_BENCHMARK_WORKDIR_NOT_EMPTY")
    work_dir.mkdir(parents=True, exist_ok=True)
    generated = asset_class == "generated_glb_fixture"
    sources_before, checkout_before = _source_hashes(generated), checkout_identity()
    start = time.monotonic()
    deadline = start + max_seconds

    def remaining():
        seconds = math.floor(deadline - time.monotonic())
        if seconds < 1:
            raise TimeoutError("ASSET_BENCHMARK_BUDGET_EXHAUSTED")
        return min(1800, seconds)

    build_start = time.perf_counter_ns()
    executable, build = build_model_probe(work_dir / "native")
    build_ms = (time.perf_counter_ns() - build_start) / 1e6
    remaining()
    request_path = work_dir / "request.aremdl"
    reference, reference_digests, request_hash, metadata = None, None, None, None
    samples = []
    rss_before = rss_status()
    for iteration in range(repeats):
        remaining()
        begin = time.perf_counter_ns()
        asset = load_asset(path, entry, profile=render_profile)
        imported = time.perf_counter_ns()
        _require(clip_index is None or clip_index < len(asset["clips"]),
                 "ASSET_BENCHMARK_CLIP_INDEX")
        metadata = asset["metadata"]
        request = write_scene(
            request_path, [{"asset": asset, "clip": clip_index}], [float(sample_time)],
            pixels=pixels, tile=tile_size,
            projection="perspective" if render_profile == "pbr" else "orthographic",
            render_profile=render_profile,
        )
        encoded = time.perf_counter_ns()
        if request_hash is None:
            request_hash = request["sha256"]
        _require(request["sha256"] == request_hash, "ASSET_BENCHMARK_REQUEST_CHANGED")
        result = run_model(executable, request_path, workers=workers, repeats=1,
                           timeout=remaining(), render_profile=render_profile)
        rendered = time.perf_counter_ns()
        buffers = _buffer_bytes(result)
        output_digests = _digests(buffers)
        if reference is None:
            reference = buffers
            reference_digests = output_digests
        _require(buffers == reference, "ASSET_BENCHMARK_REPLAY_RGBA_DEPTH_MISMATCH")
        checked = time.perf_counter_ns()
        native_receipt = result["receipt"]
        sample = dict(iteration=iteration, request_sha256=request_hash,
                      output_digests=output_digests, native_receipt=native_receipt)
        release_start = time.perf_counter_ns()
        del asset, result, buffers
        gc.collect()
        released = time.perf_counter_ns()
        sample["wall_ms"] = dict(
            import_=(imported - begin) / 1e6,
            encode=(encoded - imported) / 1e6,
            native_process_and_decode=(rendered - encoded) / 1e6,
            readback=(checked - rendered) / 1e6,
            checked_pipeline=(checked - begin) / 1e6,
            release_gc=(released - release_start) / 1e6,
            cycle_with_release=(released - begin) / 1e6,
        )
        sample["wall_ms"]["import"] = sample["wall_ms"].pop("import_")
        sample["parent_rss_after_release"] = rss_status()
        samples.append(sample)
    verify_source(path, entry)
    sources_after, checkout_after = _source_hashes(generated), checkout_identity()
    _require(sources_before == sources_after and checkout_before == checkout_after,
             "ASSET_BENCHMARK_IMPLEMENTATION_CHANGED")
    _require(hashlib.sha256(executable.read_bytes()).hexdigest() == build["binary_sha256"],
             "ASSET_BENCHMARK_BINARY_CHANGED")
    return dict(
        protocol="are.asset-pipeline-benchmark.v1", checkout=checkout_before,
        source_paths_sha256=sources_before, source_hashes_unchanged=True,
        environment=environment(), python=platform.python_version(), numpy=np.__version__,
        os=platform.platform(), build=build, build_ms_excluded=build_ms,
        input={**metadata, "asset_class": asset_class}, request_sha256=request_hash,
        config=dict(pixels=pixels, workers=workers, tile_size=tile_size,
                    sample_time=float(sample_time), clip_index=clip_index,
                    render_profile=render_profile, policy="combined",
                    grid_segments=grid_segments),
        repeats=repeats, samples=samples, reference_output=reference_digests,
        statistics_ms={name: stat([row["wall_ms"][name] for row in samples])
                       for name in WALL_FIELDS},
        statistics_native_ms={name: stat([row["native_receipt"][name][0] for row in samples])
                              for name in NATIVE_FIELDS},
        parent_rss_before=rss_before, parent_rss_after=rss_status(),
        memory_semantics="Linux parent current/cumulative peak only; native child peak and "
                         "stage-attributed RSS unmeasured; allocator release is not RSS release",
        native_process_state="fresh_process_per_invocation",
        python_process_state="controller_reused_across_invocations",
        io_cache_semantics="filesystem_page_cache_uncontrolled_identity_pre_read_not_cold_io",
        timing_scope="checked_pipeline includes GLB read/hash/import, AREMDL encoding, "
                     "process launch, serial reference, construction, three native warmups, "
                     "one baseline/candidate pair, output decode and byte/hash readback; "
                     "cycle_with_release additionally includes Python release/GC",
        native_timing_scope="native baseline/candidate total_ms is one warmed complete native "
                            "frame after construction/reference and three warmups; no GLB import",
        first_invocation_ms=samples[0]["wall_ms"]["checked_pipeline"],
        followup_invocations_ms=[row["wall_ms"]["checked_pipeline"] for row in samples[1:]],
        elapsed_seconds=time.monotonic() - start, budget_seconds=max_seconds,
        budget_semantics="checked between bounded stages; hard timeout per native process; "
                         "compiler timeout 120s; not host resource isolation",
        full_buffer_replay_parity=True, native_serial_baseline_candidate_parity=True,
        independent_asset_evidence=False, single_frame_end_to_end_latency=False,
        hardware_gpu_submitted=False, performance_promotion=False,
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    inputs = parser.add_mutually_exclusive_group(required=True)
    inputs.add_argument("--asset", type=Path)
    inputs.add_argument("--generated-fixture", action="store_true")
    parser.add_argument("--grid-segments", type=int,
                        help="generated grid segments per axis (1..256); requires --generated-fixture")
    parser.add_argument("--sha256")
    parser.add_argument("--asset-bytes", type=int)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--repeats", type=int, default=15)
    parser.add_argument("--pixels", type=int, default=64)
    parser.add_argument("--workers", type=int, default=1)
    parser.add_argument("--tile-size", type=int, default=32)
    parser.add_argument("--sample-time", type=float, default=0.)
    parser.add_argument("--clip-index", type=int)
    parser.add_argument("--render-profile", choices=("diagnostic", "pbr"), default="diagnostic")
    parser.add_argument("--max-seconds", type=int, default=600)
    args = parser.parse_args(argv)
    if args.grid_segments is not None and (not args.generated_fixture or
                                          not 1 <= args.grid_segments <= 256):
        parser.error("--grid-segments requires --generated-fixture and a value in 1..256")
    if args.generated_fixture and (args.sha256 is not None or args.asset_bytes is not None):
        parser.error("generated fixtures derive their own identity")
    if args.asset and (args.sha256 is None or args.asset_bytes is None):
        parser.error("supplied assets require --sha256 and --asset-bytes")
    if args.asset and (args.output.resolve() == args.asset.resolve() or
                       (args.output.exists() and args.asset.exists()
                        and os.path.samefile(args.output, args.asset))):
        parser.error("output cannot overwrite the asset")
    with tempfile.TemporaryDirectory(prefix="are-asset-pipeline-") as temporary:
        root = Path(temporary)
        if args.generated_fixture:
            asset = root / "generated.glb"
            if args.grid_segments is not None:
                from software_gpu.tests.test_single_origin_glb_stress import make_grid_glb
                entry = make_grid_glb(asset, segments=args.grid_segments)
            else:
                from software_gpu.tests.fixtures.glb_resource_fixture import make_resource_glb
                raw = make_resource_glb(1, bin_bytes=4096)
                asset.write_bytes(raw)
                entry = dict(sha256=hashlib.sha256(raw).hexdigest(), bytes=len(raw))
        else:
            asset, entry = args.asset, dict(sha256=args.sha256, bytes=args.asset_bytes)
        report = benchmark_asset(
            asset, entry, root / "work", repeats=args.repeats, pixels=args.pixels,
            workers=args.workers, tile_size=args.tile_size, sample_time=args.sample_time,
            clip_index=args.clip_index, render_profile=args.render_profile,
            asset_class="generated_glb_fixture" if args.generated_fixture else "supplied_glb",
            max_seconds=args.max_seconds, grid_segments=args.grid_segments,
        )
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=args.output.parent,
                                     delete=False) as handle:
        target = Path(handle.name)
        try:
            handle.write(json.dumps(report, indent=2, sort_keys=True, allow_nan=False) + "\n")
            handle.flush()
        except BaseException:
            handle.close()
            target.unlink(missing_ok=True)
            raise
    try:
        os.replace(target, args.output)
    finally:
        target.unlink(missing_ok=True)
    print("ASSET_PIPELINE_REPLAY_OK", args.output, report["input"]["sha256"], args.repeats)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
