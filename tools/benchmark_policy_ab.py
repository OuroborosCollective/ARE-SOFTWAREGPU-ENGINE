#!/usr/bin/env python3
"""Deterministic, randomized intra-process policy A/B benchmark and ablation suite.

Implements Issue #365: compares BioPipeline scheduling policies (`combined`,
`locality`, `locality+reuse`, `locality+frontier`, and factor toggles for binning,
resident worker reuse, frontier, and checkpoints) inside a single native C++17
process with deterministic seed-derived per-phase randomization, full RGBA/depth
buffer parity, SHA-256 frame hash verification, stage timings, robust dispersion
/ confidence intervals, and strict hash binding.
"""
from __future__ import annotations

import argparse
import gc
import hashlib
import json
import math
from pathlib import Path
import random
import statistics
import subprocess
import sys
import time
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from software_gpu.research.bio_workrooms import POLICIES
from software_gpu.research.model_probe import (
    SOURCES,
    build_model_probe,
    load_asset,
    run_model_ab,
    splitmix64_order,
    write_scene,
)
from tools.benchmark_bio_workrooms import environment
from tools.benchmark_models import CLIPS, COLORS, ORDER, placement, reference_sample_times

PROTOCOL = "are.policy-ab-benchmark.v1"

SUITES = {
    "ab": [
        ("ab_combined_vs_locality", ("combined", "locality")),
    ],
    "progression": [
        ("progression", ("locality", "locality+reuse", "locality+frontier", "combined")),
    ],
    "toggles": [
        ("factor_toggles", (
            "baseline", "locality", "reuse", "frontier", "checkpoints",
            "locality+reuse", "locality+frontier", "combined",
            "without-locality", "without-reuse", "without-frontier", "without-checkpoints",
        )),
    ],
}
SUITES["full"] = SUITES["ab"] + SUITES["progression"] + SUITES["toggles"]

FACTOR_CONTRASTS = (
    # Single-factor vs baseline (all off)
    ("binning_from_baseline", "binning", "baseline", "locality"),
    ("reuse_from_baseline", "reuse", "baseline", "reuse"),
    ("frontier_from_baseline", "frontier", "baseline", "frontier"),
    ("checkpoints_from_baseline", "checkpoints", "baseline", "checkpoints"),
    # Incremental combinations on top of locality
    ("reuse_over_locality", "reuse", "locality", "locality+reuse"),
    ("frontier_over_locality", "frontier", "locality", "locality+frontier"),
    ("checkpoints_and_frontier_over_locality_reuse", "frontier+checkpoints", "locality+reuse", "combined"),
    ("checkpoints_and_reuse_over_locality_frontier", "reuse+checkpoints", "locality+frontier", "combined"),
    # Leave-one-out vs combined (all on)
    ("binning_leave_one_out", "binning", "without-locality", "combined"),
    ("reuse_leave_one_out", "reuse", "without-reuse", "combined"),
    ("frontier_leave_one_out", "frontier", "without-frontier", "combined"),
    ("checkpoints_leave_one_out", "checkpoints", "without-checkpoints", "combined"),
)

TIMING_FIELDS = (
    "animated_pose_ms", "static_pose_ms", "triangle_prepare_ms", "handoff_ms",
    "render_setup_ms", "rasterization_ms", "msaa_ms", "aa_ms",
    "scheduler_binning_ms", "frame_total_ms",
    "render_setup_worker_work_ms", "rasterization_worker_work_ms",
    "msaa_worker_work_ms", "aa_worker_work_ms",
)

HISTORICAL_UNPAIRED_REFERENCE = {
    "causally_isolated": False,
    "comparison_type": "separate-process historical runs (NOT intra-process paired)",
    "source_commit": "caaa9a0479cf4e9488bc1c3209ce72d778840318",
    "workload": "animated4 (68,775 triangles, 256x256, tile 32, 4 workers, perspective, PBR)",
    "combined_median_ms": 126.420,
    "locality_median_ms": 120.428,
    "raw_frame_time_reduction_pct": 4.74,
    "raw_fps_gain_pct": 4.98,
    "note": (
        "Historical figures came from separate process runs and are strictly separated "
        "from intra-process randomized causal paired effects in this report."
    ),
}


def digest_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def canonical_json(value) -> bytes:
    return json.dumps(
        value, sort_keys=True, ensure_ascii=False, separators=(",", ":"), allow_nan=False
    ).encode("utf-8")


def source_hashes() -> dict[str, str]:
    files = (
        [f"native/symbolic/{name}" for name in SOURCES]
        + [
            "software_gpu/research/bio_workrooms.py",
            "software_gpu/research/model_probe.py",
            "software_gpu/research/model_material_import.py",
            "tools/model_reference.py",
            "tools/model_surface_reference.py",
            "tools/benchmark_bio_workrooms.py",
            "tools/benchmark_models.py",
            "tools/benchmark_policy_ab.py",
            "evidence/original-model-manifest-v1.json",
        ]
    )
    return {path: digest_bytes((ROOT / path).read_bytes()) for path in files}


def _quantile(ordered: list[float], q: float) -> float:
    i = (len(ordered) - 1) * q
    lo = int(i)
    return ordered[lo] + (ordered[min(lo + 1, len(ordered) - 1)] - ordered[lo]) * (i - lo)


def exact_median_ci95(ordered: list[float]) -> dict:
    """Distribution-free binomial order-statistic ~95% confidence interval for the median."""
    n = len(ordered)
    if n < 6:
        return dict(
            method="order-statistic-min-max-small-n",
            lower=ordered[0],
            upper=ordered[-1],
            lower_index=0,
            upper_index=n - 1,
            coverage=None,
        )
    # Exact symmetric binomial distribution for p = 0.5
    denom = 2 ** n
    cum = 0
    lo_idx = 0
    for k in range(n // 2 + 1):
        prob_tail = math.comb(n, k) / denom
        if 2.0 * (cum + prob_tail) > 0.05:
            lo_idx = k
            break
        cum += prob_tail
    hi_idx = n - 1 - lo_idx
    tail_mass = sum(math.comb(n, k) for k in range(lo_idx)) / denom
    coverage = 1.0 - 2.0 * tail_mass
    return dict(
        method="exact-binomial-order-statistic",
        lower=ordered[lo_idx],
        upper=ordered[hi_idx],
        lower_index=lo_idx,
        upper_index=hi_idx,
        coverage=coverage,
    )


def summarize_series(data: list[float]) -> dict:
    if not data or any(type(v) not in (int, float) or not math.isfinite(v) for v in data):
        raise ValueError("POLICY_AB_INVALID_SERIES")
    ordered = sorted(float(v) for v in data)
    median = statistics.median(ordered)
    return dict(
        n=len(ordered),
        median=median,
        mean=statistics.fmean(ordered),
        p95=_quantile(ordered, 0.95),
        min=ordered[0],
        max=ordered[-1],
        iqr=_quantile(ordered, 0.75) - _quantile(ordered, 0.25),
        mad=statistics.median(abs(v - median) for v in ordered),
        median_ci95=exact_median_ci95(ordered),
        raw_samples_ms=list(float(v) for v in data),
    )


def _deterministic_bootstrap_median_ci(values: list[float], seed: int, resamples: int = 2000) -> dict:
    n = len(values)
    rng = random.Random(seed)
    medians = []
    for _ in range(resamples):
        sample = [values[rng.randrange(n)] for _ in range(n)]
        medians.append(statistics.median(sample))
    medians.sort()
    return dict(
        method="deterministic-bootstrap",
        resamples=resamples,
        seed=seed,
        lower=_quantile(medians, 0.025),
        upper=_quantile(medians, 0.975),
    )


def summarize_paired(reference_values: list[float], candidate_values: list[float], *, seed: int) -> dict:
    if len(reference_values) != len(candidate_values) or not reference_values:
        raise ValueError("POLICY_AB_PAIRED_LENGTH")
    deltas = [c - r for r, c in zip(reference_values, candidate_values)]
    ratios = [r / c if c > 0 else float("inf") for r, c in zip(reference_values, candidate_values)]
    if any(not math.isfinite(x) for x in deltas + ratios):
        raise ValueError("POLICY_AB_NONFINITE_RATIO")
    fps_gains_pct = [(ratio - 1.0) * 100.0 for ratio in ratios]
    median_delta = statistics.median(deltas)
    median_ratio = statistics.median(ratios)
    return dict(
        n=len(deltas),
        paired_deltas_ms=deltas,
        paired_ratios=ratios,
        median_delta_ms=median_delta,
        delta_iqr_ms=_quantile(sorted(deltas), 0.75) - _quantile(sorted(deltas), 0.25),
        delta_mad_ms=statistics.median(abs(v - median_delta) for v in deltas),
        delta_ci95_ms=_deterministic_bootstrap_median_ci(deltas, seed),
        median_ratio=median_ratio,
        ratio_ci95=_deterministic_bootstrap_median_ci(ratios, seed + 1),
        median_fps_gain_pct=statistics.median(fps_gains_pct),
        candidate_faster_pairs=sum(c < r for r, c in zip(reference_values, candidate_values)),
        reference_faster_pairs=sum(r < c for r, c in zip(reference_values, candidate_values)),
        ties=sum(r == c for r, c in zip(reference_values, candidate_values)),
    )


def evaluate_winner(variant_records: dict[str, dict]) -> dict:
    """Select the fastest variant ONLY among policies passing all parity & hash gates."""
    eligibility = {}
    eligible_policies = []
    for pol, rec in variant_records.items():
        buf_ok = bool(rec.get("full_buffer_parity") is True)
        hash_ok = bool(rec.get("hash_parity") is True)
        reasons = []
        if not buf_ok:
            reasons.append("full_buffer_parity_failed")
        if not hash_ok:
            reasons.append("hash_parity_failed")
        is_eligible = len(reasons) == 0
        eligibility[pol] = dict(
            eligible=is_eligible,
            full_buffer_parity=buf_ok,
            hash_parity=hash_ok,
            disqualification_reasons=reasons,
        )
        if is_eligible:
            eligible_policies.append(pol)
    if not eligible_policies:
        return dict(
            winner=None,
            winner_median_total_ms=None,
            eligibility=eligibility,
            reason="all candidates disqualified due to parity or hash failure",
        )
    winner = min(
        eligible_policies,
        key=lambda pol: variant_records[pol]["total_ms"]["median"],
    )
    return dict(
        winner=winner,
        winner_median_total_ms=variant_records[winner]["total_ms"]["median"],
        eligibility=eligibility,
        reason="lowest median frame time among parity- and hash-verified policies",
    )


def compute_pipeline_sha256(*, input_sha256: str, binary_sha256: str, config: dict,
                            policies: list[str], seed: int) -> str:
    return digest_bytes(canonical_json({
        "input_sha256": input_sha256,
        "binary_sha256": binary_sha256,
        "config": config,
        "policies": list(policies),
        "seed": seed,
    }))


def _load_workload(assets_dir: Path, *, manifest_path: Path, cases: str,
                   pixels: int, tile: int, repeats: int,
                   projection: str, render_profile: str, output_dir: Path):
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    entries = {e["alias"]: e for e in manifest["files"] if "duplicate_of" not in e}
    scene_sets = {
        "animated4": list(ORDER[:4]),
        "static2": list(ORDER[4:6]),
        "arena6": list(ORDER[:6]),
        "all9": list(ORDER),
    }
    requested = [v.strip() for v in cases.split(",") if v.strip()]
    if len(requested) != 1:
        raise ValueError("POLICY_AB_SINGLE_CASE_REQUIRED")
    case_name = requested[0]
    if case_name in scene_sets:
        aliases = [a for a in scene_sets[case_name] if a in entries]
        if len(aliases) != len(scene_sets[case_name]):
            raise ValueError(f"POLICY_AB_MISSING_ALIASES_FOR_{case_name}")
    elif case_name in entries:
        aliases = [case_name]
    else:
        raise ValueError(f"POLICY_AB_UNKNOWN_CASE:{case_name}")

    assets = {
        alias: load_asset(assets_dir / entries[alias]["file"], entries[alias], profile=render_profile)
        for alias in aliases
    }
    instances = []
    for alias in aliases:
        asset = assets[alias]
        clip_name = CLIPS.get(alias)
        clip = next((j for j, c in enumerate(asset["clips"]) if c["name"] == clip_name), None)
        if clip is None and asset["clips"]:
            clip = 0
        m = np.eye(4)
        if len(aliases) > 1:
            transforms = dict(
                mage=(-1.25, 0, -0.7, 1, 0),
                assassin=(1.25, 0, -0.7, 1, 3.14),
                axe=(-1.25, 0, 1.3, 1, 0),
                sword=(1.25, 0, 1.3, 1, 3.14),
                log=(-2.7, -0.8, 2.7, 0.7, 0.4),
                boulder=(2.6, -0.7, 2.5, 0.8, 0),
                crystal=(-3.1, 0.1, -2.5, 1.1, 0),
                armor=(3.1, 0.2, -2.5, 1.25, 0),
                wisteria=(0, 1.2, -4, 2.4, 0),
            )
            if alias in transforms:
                m = placement(*transforms[alias])
        instances.append(dict(asset=asset, clip=clip, color=COLORS.get(alias, [185, 195, 215, 255]), placement=m))

    duration = (
        max(
            assets[x]["clips"][instances[i]["clip"]]["duration"]
            for i, x in enumerate(aliases)
            if instances[i]["clip"] is not None
        )
        if any(x["clip"] is not None for x in instances)
        else 0.0
    )
    sample_times = reference_sample_times(duration, repeats)
    request_path = output_dir / "render-input.bin"
    metadata = write_scene(
        request_path, instances, sample_times,
        pixels=pixels, tile=tile, projection=projection, render_profile=render_profile,
    )
    asset_hashes = {
        alias: {
            "file": entries[alias]["file"],
            "sha256": entries[alias]["sha256"],
            "bytes": entries[alias]["bytes"],
            "triangles": assets[alias]["metadata"]["triangles"],
        }
        for alias in aliases
    }
    del assets, instances
    gc.collect()
    return case_name, aliases, asset_hashes, request_path, metadata


def _run_group(exe: Path, request_path: Path, metadata: dict, *,
               group_name: str, policies: tuple[str, ...], workers: int,
               repeats: int, seed: int, render_profile: str,
               lighting_profile: str, binary_sha256: str, config: dict) -> dict:
    result = run_model_ab(
        exe, request_path, list(policies),
        workers=workers, repeats=repeats, seed=seed,
        render_profile=render_profile, lighting_profile=lighting_profile,
    )
    native = result["receipt"]
    if (
        native["triangles"] != metadata["triangles"]
        or native["vertices"] != metadata["vertices"]
        or native["projection"] != metadata["projection"]
        or native["render_profile"] != metadata["render_profile"]
        or native["models"] != len(metadata["instances"])
        or result["frames"].shape != (repeats, config["pixels"], config["pixels"], 4)
    ):
        raise AssertionError("POLICY_AB_REQUEST_RECEIPT_MISMATCH")

    raw_measurements = {}
    anchor_pol = policies[0]
    anchor_hashes = native["variants"][anchor_pol]["frame_hashes"]
    for pol in policies:
        v = native["variants"][pol]
        all_buf_ok = all(h["full_buffer_parity"] is True for h in v["frame_hashes"])
        all_hash_ok = all(
            h["rgba_sha256"] == ah["rgba_sha256"]
            and h["resolved_sha256"] == ah["resolved_sha256"]
            and h["depth_sha256"] == ah["depth_sha256"]
            for h, ah in zip(v["frame_hashes"], anchor_hashes)
        )
        stages = {
            field: summarize_series([ft[field] for ft in v["frame_timings"]])
            for field in TIMING_FIELDS
        }
        raw_measurements[pol] = dict(
            policy_flags=next(p for p in native["policies"] if p["name"] == pol),
            full_buffer_parity=all_buf_ok,
            hash_parity=all_hash_ok,
            total_ms=summarize_series(v["total_ms"]),
            geometry_ms=summarize_series(v["geometry_ms"]),
            render_ms=summarize_series(v["render_ms"]),
            cpu_ms=summarize_series(v["cpu_ms"]),
            stage_timings=stages,
            frame_hashes=v["frame_hashes"],
        )

    paired_effects = []
    # Pair against anchor policy (policies[0]), plus explicit locality vs combined if both present.
    pair_specs = [(policies[0], pol) for pol in policies[1:]]
    if "combined" in policies and "locality" in policies and (policies[0], policies[1]) not in (
        ("combined", "locality"), ("locality", "combined")
    ):
        pair_specs.append(("combined", "locality"))

    for idx, (ref_pol, cand_pol) in enumerate(pair_specs):
        pair_seed = seed + idx * 1009
        paired_effects.append(dict(
            reference_policy=ref_pol,
            candidate_policy=cand_pol,
            causal_isolation="intra-process-randomized-per-phase",
            total_ms=summarize_paired(
                raw_measurements[ref_pol]["total_ms"]["raw_samples_ms"],
                raw_measurements[cand_pol]["total_ms"]["raw_samples_ms"],
                seed=pair_seed,
            ),
            render_ms=summarize_paired(
                raw_measurements[ref_pol]["render_ms"]["raw_samples_ms"],
                raw_measurements[cand_pol]["render_ms"]["raw_samples_ms"],
                seed=pair_seed + 100,
            ),
            full_buffer_parity=(
                raw_measurements[ref_pol]["full_buffer_parity"]
                and raw_measurements[cand_pol]["full_buffer_parity"]
            ),
            hash_parity=(
                raw_measurements[ref_pol]["hash_parity"]
                and raw_measurements[cand_pol]["hash_parity"]
            ),
        ))

    factor_ablations = []
    for c_idx, (contrast_name, factor, off_pol, on_pol) in enumerate(FACTOR_CONTRASTS):
        if off_pol in raw_measurements and on_pol in raw_measurements:
            factor_ablations.append(dict(
                contrast=contrast_name,
                factor=factor,
                off_policy=off_pol,
                on_policy=on_pol,
                causal_isolation="intra-process-randomized-per-phase",
                total_ms=summarize_paired(
                    raw_measurements[off_pol]["total_ms"]["raw_samples_ms"],
                    raw_measurements[on_pol]["total_ms"]["raw_samples_ms"],
                    seed=seed + 5000 + c_idx * 101,
                ),
                render_ms=summarize_paired(
                    raw_measurements[off_pol]["render_ms"]["raw_samples_ms"],
                    raw_measurements[on_pol]["render_ms"]["raw_samples_ms"],
                    seed=seed + 5050 + c_idx * 101,
                ),
                full_buffer_parity=(
                    raw_measurements[off_pol]["full_buffer_parity"]
                    and raw_measurements[on_pol]["full_buffer_parity"]
                ),
                hash_parity=(
                    raw_measurements[off_pol]["hash_parity"]
                    and raw_measurements[on_pol]["hash_parity"]
                ),
            ))

    winner_eval = evaluate_winner(raw_measurements)
    pipeline_sha256 = compute_pipeline_sha256(
        input_sha256=metadata["sha256"],
        binary_sha256=binary_sha256,
        config=config,
        policies=list(policies),
        seed=seed,
    )
    return dict(
        group=group_name,
        policies=list(policies),
        seed=seed,
        repeats=repeats,
        warmups=native["warmups"],
        intra_process=native["intra_process"],
        randomization=native["randomization"],
        round_orders=native["round_orders"],
        pipeline_sha256=pipeline_sha256,
        response_sha256=native["response_sha256"],
        frame_sha256=native["frame_sha256"],
        final_resolved_sha256=native["final_resolved_sha256"],
        final_depth_sha256=native["final_depth_sha256"],
        construction_fit_and_serial_reference_ms=native["construction_fit_and_serial_reference_ms"],
        sample_writes=native["sample_writes"],
        raw_measurements=raw_measurements,
        paired_effects=paired_effects,
        factor_ablations=factor_ablations,
        winner=winner_eval,
    )


def verify_report(report: dict) -> bool:
    """Strictly verify receipt integrity, hashes, permutations, statistics, and winner."""
    if not isinstance(report, dict) or report.get("protocol") != PROTOCOL or report.get("status") != "PASS":
        raise ValueError("POLICY_AB_PROTOCOL")
    checksum = report.get("report_sha256")
    payload = {k: v for k, v in report.items() if k != "report_sha256"}
    if not isinstance(checksum, str) or checksum != digest_bytes(canonical_json(payload)):
        raise ValueError("POLICY_AB_REPORT_DIGEST")
    if report.get("source_sha256_before") != report.get("source_sha256_after"):
        raise ValueError("POLICY_AB_SOURCE_DRIFT")
    hashes = report.get("hashes", {})
    if not hashes.get("binary_sha256") or not hashes.get("input_sha256") or not hashes.get("assets"):
        raise ValueError("POLICY_AB_HASH_BINDING_MISSING")
    hist = report.get("historical_unpaired_reference")
    if not isinstance(hist, dict) or hist.get("causally_isolated") is not False:
        raise ValueError("POLICY_AB_HISTORICAL_SEPARATION")
    groups = report.get("groups")
    if not isinstance(groups, list) or not groups:
        raise ValueError("POLICY_AB_NO_GROUPS")

    cfg = report.get("config", {})
    repeats = cfg.get("repeats")
    if type(repeats) is not int or not 15 <= repeats <= 30:
        raise ValueError("POLICY_AB_REPEATS_BELOW_MINIMUM")
    if cfg.get("warmups") != 3:
        raise ValueError("POLICY_AB_WARMUPS")

    for group in groups:
        policies = group.get("policies")
        seed = group.get("seed")
        if not isinstance(policies, list) or len(policies) < 2:
            raise ValueError("POLICY_AB_GROUP_POLICIES")
        if group.get("intra_process") is not True or group.get("warmups") != 3:
            raise ValueError("POLICY_AB_INTRA_PROCESS_REQUIRED")
        expected_orders = splitmix64_order(seed, policies, repeats)
        if group.get("round_orders") != expected_orders:
            raise ValueError("POLICY_AB_ORDER_MISMATCH")
        expected_pipeline = compute_pipeline_sha256(
            input_sha256=hashes["input_sha256"],
            binary_sha256=hashes["binary_sha256"],
            config=cfg,
            policies=policies,
            seed=seed,
        )
        if group.get("pipeline_sha256") != expected_pipeline:
            raise ValueError("POLICY_AB_PIPELINE_HASH_MISMATCH")

        raw = group.get("raw_measurements", {})
        if set(raw.keys()) != set(policies):
            raise ValueError("POLICY_AB_VARIANTS_MISMATCH")
        anchor_hashes = raw[policies[0]].get("frame_hashes")
        for pol in policies:
            rec = raw[pol]
            samples = rec.get("total_ms", {}).get("raw_samples_ms")
            if not isinstance(samples, list) or len(samples) != repeats:
                raise ValueError("POLICY_AB_SAMPLE_COUNT")
            recomputed = summarize_series(samples)
            for k in ("median", "p95", "min", "max", "iqr", "mad"):
                if not math.isclose(rec["total_ms"][k], recomputed[k], rel_tol=0.0, abs_tol=1e-9):
                    raise ValueError("POLICY_AB_STATS_MISMATCH")
            fhashes = rec.get("frame_hashes")
            if not isinstance(fhashes, list) or len(fhashes) != repeats:
                raise ValueError("POLICY_AB_FRAME_HASHES")
            if rec.get("full_buffer_parity") is not all(h.get("full_buffer_parity") is True for h in fhashes):
                raise ValueError("POLICY_AB_PARITY_FLAG_MISMATCH")
            expected_hash_parity = all(
                h.get("rgba_sha256") == ah.get("rgba_sha256")
                and h.get("resolved_sha256") == ah.get("resolved_sha256")
                and h.get("depth_sha256") == ah.get("depth_sha256")
                for h, ah in zip(fhashes, anchor_hashes)
            )
            if rec.get("hash_parity") is not expected_hash_parity:
                raise ValueError("POLICY_AB_HASH_PARITY_FLAG_MISMATCH")

        expected_winner = evaluate_winner(raw)
        if group.get("winner") != expected_winner:
            raise ValueError("POLICY_AB_WINNER_MISMATCH")
        win_pol = expected_winner.get("winner")
        if win_pol is not None:
            if not (raw[win_pol]["full_buffer_parity"] and raw[win_pol]["hash_parity"]):
                raise ValueError("POLICY_AB_INELIGIBLE_WINNER")

        for pe in group.get("paired_effects", []):
            if pe.get("causal_isolation") != "intra-process-randomized-per-phase":
                raise ValueError("POLICY_AB_CAUSAL_TAG")
            ref_s = raw[pe["reference_policy"]]["total_ms"]["raw_samples_ms"]
            cand_s = raw[pe["candidate_policy"]]["total_ms"]["raw_samples_ms"]
            exp_med = statistics.median(c - r for r, c in zip(ref_s, cand_s))
            if not math.isclose(pe["total_ms"]["median_delta_ms"], exp_med, rel_tol=0.0, abs_tol=1e-9):
                raise ValueError("POLICY_AB_PAIRED_DELTA_MISMATCH")
    return True


def run_benchmark(
    *,
    assets_dir: Path,
    manifest_path: Path,
    output_dir: Path,
    suite: str = "full",
    custom_policies: tuple[str, ...] | None = None,
    cases: str = "animated4",
    pixels: int = 256,
    tile: int = 32,
    workers: int = 4,
    repeats: int = 15,
    seed: int = 365,
    projection: str = "perspective",
    render_profile: str = "pbr",
    lighting_profile: str = "legacy",
    workload_kind: str = "verified-original",
    max_seconds: int = 1800,
) -> dict:
    if not 15 <= repeats <= 30:
        raise ValueError("POLICY_AB_REPEATS_RANGE")
    if not 1 <= max_seconds <= 3600:
        raise ValueError("POLICY_AB_BUDGET_RANGE")
    if render_profile == "pbr" and projection != "perspective":
        raise ValueError("POLICY_AB_PBR_REQUIRES_PERSPECTIVE")
    if custom_policies is not None:
        if len(custom_policies) < 2 or len(set(custom_policies)) != len(custom_policies):
            raise ValueError("MODEL_COMPARE_POLICIES")
        for p_name in custom_policies:
            if p_name not in POLICIES:
                raise ValueError(f"POLICY_AB_UNKNOWN_POLICY:{p_name}")
        group_specs = [("custom", custom_policies)]
    else:
        if suite not in SUITES:
            raise ValueError(f"POLICY_AB_UNKNOWN_SUITE:{suite}")
        group_specs = SUITES[suite]

    output_dir = Path(output_dir).resolve()
    output_dir.mkdir(parents=True, exist_ok=True)
    started = time.monotonic()
    before_sources = source_hashes()
    exe, build_receipt = build_model_probe(output_dir / "native")

    case_name, aliases, asset_hashes, request_path, input_meta = _load_workload(
        assets_dir=Path(assets_dir).resolve(),
        manifest_path=Path(manifest_path).resolve(),
        cases=cases,
        pixels=pixels,
        tile=tile,
        repeats=repeats,
        projection=projection,
        render_profile=render_profile,
        output_dir=output_dir,
    )

    config = dict(
        case=case_name,
        aliases=aliases,
        workload_kind=workload_kind,
        pixels=pixels,
        tile=tile,
        workers=workers,
        repeats=repeats,
        warmups=3,
        seed=seed,
        projection=projection,
        render_profile=render_profile,
        lighting_profile=lighting_profile,
        execution_model="intra-process-randomized-per-phase",
    )

    groups = []
    for idx, (group_name, policies) in enumerate(group_specs):
        if time.monotonic() - started > max_seconds:
            raise TimeoutError("POLICY_AB_BUDGET_EXHAUSTED")
        group_seed = seed + idx * 10007
        groups.append(_run_group(
            exe, request_path, input_meta,
            group_name=group_name,
            policies=policies,
            workers=workers,
            repeats=repeats,
            seed=group_seed,
            render_profile=render_profile,
            lighting_profile=lighting_profile,
            binary_sha256=build_receipt["binary_sha256"],
            config=config,
        ))

    if request_path.exists():
        request_path.unlink()

    after_sources = source_hashes()
    if before_sources != after_sources:
        raise AssertionError("POLICY_AB_SOURCE_DRIFT")

    try:
        head_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    except Exception:
        head_sha = None

    primary = groups[0]
    report = dict(
        protocol=PROTOCOL,
        status="PASS",
        issue=365,
        head_commit=head_sha,
        environment=environment(),
        build=build_receipt,
        config=config,
        input_metadata=input_meta,
        hashes=dict(
            manifest_sha256=digest_bytes(Path(manifest_path).read_bytes()),
            assets=asset_hashes,
            input_sha256=input_meta["sha256"],
            binary_sha256=build_receipt["binary_sha256"],
            source_sha256=before_sources,
        ),
        source_sha256_before=before_sources,
        source_sha256_after=after_sources,
        # Explicit separation required by Issue #365:
        raw_measurements=primary["raw_measurements"],
        paired_effects=primary["paired_effects"],
        factor_ablations=(
            groups[-1]["factor_ablations"] if groups[-1]["factor_ablations"] else primary["factor_ablations"]
        ),
        historical_unpaired_reference=HISTORICAL_UNPAIRED_REFERENCE,
        groups=groups,
        elapsed_seconds=time.monotonic() - started,
    )
    report["report_sha256"] = digest_bytes(canonical_json(report))
    verify_report(report)
    (output_dir / "policy-ab-receipt.json").write_text(
        json.dumps(report, sort_keys=True, indent=2, allow_nan=False) + "\n",
        encoding="utf-8",
    )
    return report


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--assets", help="Directory containing SHA-256 verified GLB files")
    p.add_argument(
        "--manifest",
        default=str(ROOT / "evidence/original-model-manifest-v1.json"),
        help="Path to GLB manifest JSON (defaults to original-model-manifest-v1.json)",
    )
    p.add_argument("--output-dir", help="Directory to write build artifacts and policy-ab-receipt.json")
    p.add_argument("--verify", help="Verify an existing policy-ab-receipt.json and exit")
    p.add_argument("--suite", choices=tuple(SUITES.keys()), default="full")
    p.add_argument("--policies", help="Optional comma-separated explicit policy list (overrides --suite)")
    p.add_argument("--cases", default="animated4")
    p.add_argument("--pixels", type=int, default=256)
    p.add_argument("--tile", type=int, default=32)
    p.add_argument("--workers", type=int, default=4)
    p.add_argument("--repeats", type=int, default=15)
    p.add_argument("--seed", type=int, default=365)
    p.add_argument("--projection", choices=("orthographic", "perspective"), default="perspective")
    p.add_argument("--render-profile", choices=("diagnostic", "pbr"), default="pbr")
    p.add_argument("--lighting-profile", choices=("legacy", "studio-v1"), default="legacy")
    p.add_argument(
        "--workload-kind",
        choices=("verified-original", "synthetic-test-fixture"),
        default="verified-original",
    )
    p.add_argument("--seconds", type=int, default=1800)
    args = p.parse_args(argv)

    if args.verify:
        if args.output_dir or args.assets:
            p.error("--verify cannot be combined with --output-dir or --assets")
        doc = json.loads(Path(args.verify).read_text(encoding="utf-8"))
        verify_report(doc)
        print("POLICY_AB_RECEIPT_OK", doc["report_sha256"])
        return

    if not args.assets or not args.output_dir:
        p.error("--assets and --output-dir are required unless --verify is given")
    custom = tuple(v.strip() for v in args.policies.split(",") if v.strip()) if args.policies else None
    report = run_benchmark(
        assets_dir=Path(args.assets),
        manifest_path=Path(args.manifest),
        output_dir=Path(args.output_dir),
        suite=args.suite,
        custom_policies=custom,
        cases=args.cases,
        pixels=args.pixels,
        tile=args.tile,
        workers=args.workers,
        repeats=args.repeats,
        seed=args.seed,
        projection=args.projection,
        render_profile=args.render_profile,
        lighting_profile=args.lighting_profile,
        workload_kind=args.workload_kind,
        max_seconds=args.seconds,
    )
    for g in report["groups"]:
        print(
            "GROUP", g["group"],
            "winner=", g["winner"]["winner"],
            "median_ms=", g["winner"]["winner_median_total_ms"],
            flush=True,
        )
    print("POLICY_AB_PASS", report["report_sha256"], flush=True)


if __name__ == "__main__":
    main()
