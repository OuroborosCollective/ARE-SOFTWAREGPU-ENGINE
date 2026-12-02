"""Measure learning costs and cache delivery against the same fixed renderer."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import platform
from statistics import median
import subprocess
from tempfile import TemporaryDirectory
from time import perf_counter_ns
from unittest.mock import patch

import numpy as np

from software_gpu.benchmarks.compare_layered_frames import quad, reference_particle, scene
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.learning import LocalLearner
from software_gpu.refinement import decision, read_profiles
from software_gpu.research.layered_frame import LayeredFrameRenderer, OpaqueParticle


def _inputs(mode, index, size):
    if mode == "moving":
        return ([quad(0, 0, .98, .5, .42), quad(-.4 if index == 0 else .4, .1, .14, -.2, .8)], [])
    disks = ([OpaqueParticle((i*19+3*index) % size, (i*13+2*index) % size, 1+i%12,
                             (37+i, 92, 178, 255), .05+.1*(i%9)) for i in range(32)]
             if mode == "particles" else [])
    return scene(index, "camera" if mode == "camera" else "static"), disks


def _one_case(mode, size, frames, path, *, frozen=False):
    with patch.dict(os.environ, ARE_LEARNING_DB="off"):
        reference = SoftwareRasterizer(Framebuffer(size, size), 16, 1, "tiles")
        start = perf_counter_ns()
        baseline = LayeredFrameRenderer(size, size)
        fixed_startup_ns = perf_counter_ns() - start
    with patch.dict(os.environ, ARE_LEARNING_DB=str(path), ARE_REFINEMENT_MODE="apply" if frozen else "learn"):
        start = perf_counter_ns()
        tuning = LayeredFrameRenderer(size, size)
        tuned_startup_ns = perf_counter_ns() - start
    poses = 1 if mode == "static" else 2 if mode == "moving" else 3
    inputs = [_inputs(mode, i, size) for i in range(poses)]
    expected = []
    raw = []
    events = []
    applied = []
    try:
        # Independent scalar raster, live disk equation, outside timed sections.
        for draws, particles in inputs:
            reference.fb.clear()
            for draw in draws:
                reference.draw_mesh(*draw)
            for disk in particles:
                reference_particle(reference.fb, disk)
            expected.append((reference.fb.color_buffer.tobytes(), reference.fb.depth_buffer.tobytes()))
        for i in range(frames):
            pose = i % poses
            draws, particles = inputs[pose]
            times = [0, 0]
            counters = {}
            order = ((0, baseline), (1, tuning))
            for lane, renderer in (order if i % 2 == 0 else reversed(order)):
                start = perf_counter_ns()
                image, receipt = renderer.render(draws, particles=particles)
                times[lane] = perf_counter_ns() - start
                if (image.color_buffer.tobytes(), image.depth_buffer.tobytes()) != expected[pose]:
                    raise RuntimeError(f"color/depth mismatch: {mode=} {pose=} {i=} {lane=}")
                if lane == 1:
                    counters = receipt
            step = counters.get("refinement", {})
            outcome = step.get("outcome", "fixed")
            if "sample" in step:
                events.append(dict(frame=i, **step))
            if outcome in ("serving", "applied", "fixed"):
                applied.append(times)
            raw.append([pose, *times, outcome, counters["rasterized_tiles"], counters["reused_tiles"]])
    finally:
        reference.executor.shutdown()
        baseline.close()
        tuning.close()
    profiles = []
    for p in read_profiles(LocalLearner(path, create=False)):
        history = []
        for record in p["history"]:
            if record["outcome"] == "accepted":
                if not decision(record["pairs"]) or not all(
                        pair["reference_hash"] == pair["candidate_hash"] for pair in record["pairs"]):
                    raise AssertionError("invalid persisted approval")
            history.append({k: v for k, v in record.items() if k != "pairs"})
        profiles.append(dict(scope=p["scope"], revision=p["revision"], settings=p["settings"], history=history))
    startup = [fixed_startup_ns, tuned_startup_ns]
    return dict(startup_ns_fixed_tuned=startup, reference_hashes=[dict(rgba=hashlib.sha256(c).hexdigest(), depth=hashlib.sha256(d).hexdigest())
                                  for c, d in expected], frames=raw, probes=events, profiles=profiles,
                outcomes=dict(Counter(r[3] for r in raw)),
                total_ms_fixed_tuned=[(startup[lane] + sum(r[lane+1] for r in raw))/1e6 for lane in (0, 1)],
                serving_median_ms_fixed_tuned=[median(t[lane] for t in applied)/1e6 for lane in (0, 1)]
                if applied else None)


def compare(size=128, frames=160):
    if not 16 <= size <= 512 or not 8 <= frames <= 1024:
        raise ValueError("size must be 16..512 and frames 8..1024")
    root = Path(__file__).resolve().parents[2]
    paths = ("research/layered_frame.py", "refinement.py", "learning.py", "graphics/plan_refinement.py",
             "graphics/learned_tiles.py", "graphics/rasterizer.py", "graphics/framebuffer.py",
             "graphics/preparation_cache.py", "graphics/tile_backend.py", "graphics/surface_plan.py",
             "graphics/geometry.py", "graphics/shader.py", "graphics/batch_shader.py",
             "benchmarks/compare_layered_frames.py", "benchmarks/compare_frame_refinement.py")
    report = dict(revision=subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip(),
                  protocol="are.frame-refinement.v2", python=platform.python_version(), numpy=np.__version__,
                  machine=platform.machine(), platform=platform.platform(), width=size, height=size, workers=1,
                  cpu_affinity=sorted(os.sched_getaffinity(0)) if hasattr(os, "sched_getaffinity") else None,
                  openblas_threads=os.environ.get("OPENBLAS_NUM_THREADS"), frames_per_case=frames,
                  frame_columns=["pose", "fixed_ns", "tuned_ns", "outcome", "rasterized_tiles", "reused_tiles"],
                  sources_sha256={p: hashlib.sha256((root/"software_gpu"/p).read_bytes()).hexdigest() for p in paths},
                  cases={})
    with TemporaryDirectory() as folder:
        for mode in ("static", "moving", "camera", "particles"):
            path = Path(folder)/(mode+".sqlite")
            training = _one_case(mode, size, frames, path)
            # New sessions and cold image caches; only the checked SQLite
            # settings survive. No probes or profile updates are allowed.
            frozen = _one_case(mode, size, frames, path, frozen=True)
            if training["profiles"] != frozen["profiles"] or frozen["probes"]:
                raise RuntimeError("apply-only phase changed the learned profiles")
            fixed_init, tuned_init = training["startup_ns_fixed_tuned"]
            cumulative = fixed_init - tuned_init + sum(r[1]-r[2] for r in training["frames"])
            fixed_init, tuned_init = frozen["startup_ns_fixed_tuned"]
            balances = [cumulative + fixed_init - tuned_init]
            for row in frozen["frames"]:
                balances.append(balances[-1] + row[1] - row[2])
            last_unpaid = max((i for i, v in enumerate(balances) if v <= 0), default=-1)
            training["frozen"] = {k: v for k, v in frozen.items() if k not in ("profiles", "reference_hashes", "probes")}
            training["net_ns_after_training"] = cumulative
            training["net_ns_after_frozen"] = balances[-1]
            training["recovered_after_frozen_uses"] = last_unpaid + 1 if balances[-1] > 0 else None
            report["cases"][mode] = training
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--size", type=int, default=128)
    parser.add_argument("--frames", type=int, default=160)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.write_text(json.dumps(compare(args.size, args.frames), separators=(",", ":"), allow_nan=False)+"\n")
