"""Fail-closed comparison of two REAL CPU surface-plan benchmark receipts.

This tool NEVER runs a renderer and NEVER certifies a causal speedup. The input
receipts must come from two actual 15+ repetition full-draw executions of
software_gpu.benchmarks.compare_surface_plans, with matching host, scene and
reference image/depth bytes. Synthetic data is acceptable ONLY for parser tests,
never as performance evidence.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
from pathlib import Path
import re
import stat
import statistics
import subprocess
import sys
import tempfile

PROTOCOL = "are.cpu-e2e-revision-compare.v1"
INPUT_PROTOCOL = "are.surface-plan-benchmark.v1"
_SHA256 = re.compile(r"^[a-f0-9]{64}$")
_GIT_SHA = re.compile(r"^[a-f0-9]{40}$")
MIN_REPEATS = 15
MAX_RECEIPT_BYTES = 16 * 1024 * 1024
MAX_SOURCE_BYTES = 4 * 1024 * 1024
BENCHMARK_SOURCE = "software_gpu/benchmarks/compare_surface_plans.py"
FIXTURE_SOURCE = "software_gpu/benchmarks/compare_tile_backends.py"
REQUIRED_SOURCES = frozenset((
    "software_gpu/benchmarks/compare_surface_plans.py",
    "software_gpu/benchmarks/compare_tile_backends.py",
    "software_gpu/integrations/aurion/offline_render_worker.py",
    "software_gpu/graphics/rasterizer.py",
    "software_gpu/graphics/geometry.py",
    "software_gpu/graphics/tile_backend.py",
    "software_gpu/graphics/surface_plan.py",
    "software_gpu/graphics/framebuffer.py",
    "software_gpu/graphics/batch_shader.py",
    "software_gpu/graphics/shader.py",
))


class EvidenceRejected(ValueError):
    """Invalid or non-comparable measurements; never interpreted as a pass."""


def require(ok: bool, code: str) -> None:
    if not ok:
        raise EvidenceRejected(code)


def _sha256(value: object) -> bool:
    return isinstance(value, str) and _SHA256.fullmatch(value) is not None


def _finite_positive(value: object) -> bool:
    try:
        return type(value) in (int, float) and math.isfinite(value) and value > 0
    except OverflowError:
        return False


def _percentile(values: list[float], percentile: float) -> float:
    ordered = sorted(values)
    k = (len(ordered) - 1) * percentile
    low, high = math.floor(k), math.ceil(k)
    return ordered[low] + (ordered[high] - ordered[low]) * (k - low)


def audit(receipt: dict) -> dict[str, dict]:
    """Validate schema and reported aggregates; do not claim to rerender data."""
    require(isinstance(receipt, dict) and receipt.get("protocol") == INPUT_PROTOCOL,
            "RECEIPT_PROTOCOL_INVALID")
    checkout = receipt.get("checkout")
    require(isinstance(checkout, dict)
            and isinstance(checkout.get("head"), str)
            and _GIT_SHA.fullmatch(checkout["head"]) is not None
            and checkout.get("tracked_sources_clean") is True, "GIT_REVISION_UNVERIFIED")
    require(_sha256(receipt.get("benchmark_source_sha256"))
            and _sha256(receipt.get("fixture_source_sha256")),
            "BENCHMARK_SOURCE_UNBOUND")
    sources = receipt.get("source_paths_sha256")
    require(isinstance(sources, dict) and REQUIRED_SOURCES == sources.keys()
            and all(_sha256(digest) for digest in sources.values()),
            "SOURCE_HASHES_INVALID")
    require(receipt["benchmark_source_sha256"] == sources[BENCHMARK_SOURCE]
            and receipt["fixture_source_sha256"] == sources[FIXTURE_SOURCE],
            "BENCHMARK_SOURCE_CONFLICT")
    require(all(isinstance(receipt.get(key), str) and receipt[key]
                for key in ("python", "numpy", "os")), "ENVIRONMENT_UNBOUND")
    require(isinstance(receipt.get("environment"), dict)
            and isinstance(receipt["environment"].get("cpu_model"), str)
            and bool(receipt["environment"]["cpu_model"])
            and isinstance(receipt["environment"].get("thread_env"), dict),
            "HOST_IDENTITY_UNBOUND")
    cases = receipt.get("results")
    require(isinstance(cases, list) and bool(cases), "SCENES_MISSING")
    seen: dict[str, dict] = {}
    for case in cases:
        require(isinstance(case, dict) and isinstance(case.get("scene"), str)
                and bool(case["scene"]) and case["scene"] not in seen, "SCENE_DUPLICATE_OR_INVALID")
        require(case.get("byte_identical") is True
                and case.get("gpu_parity_established") is False
                and all(_sha256(case.get(key))
                        for key in ("image_sha256", "color_sha256", "depth_sha256")),
                "FRAME_PARITY_UNVERIFIED")
        # Older v1 producers always used the renderer's default tile_size=32.
        # The producer measures draw_mesh, never asset import or output encoding.
        require(case.get("measurement_scope", "full_cpu_draw") == "full_cpu_draw",
                "MEASUREMENT_SCOPE_INVALID")
        require(type(case.get("tile_size", 32)) is int
                and case.get("tile_size", 32) > 0, "TILE_SIZE_INVALID")
        require(isinstance(case.get("scene_spec"), dict), "SCENE_SPEC_MISSING")
        require(type(case.get("pixels")) is int and case["pixels"] > 0
                and type(case.get("workers")) is int and case["workers"] > 0
                and type(case.get("triangles")) is int and case["triangles"] >= 0,
                "SCENE_SIZE_INVALID")
        samples = case.get("samples_ms")
        medians = case.get("median_frame_ms")
        require(type(case.get("repeats")) is int and case["repeats"] >= MIN_REPEATS,
                "TIMING_SAMPLES_INVALID")
        require(isinstance(samples, dict) and isinstance(medians, dict)
                and "tiles" in samples and "tiles" in medians
                and samples.keys() == medians.keys(), "TIMING_MODES_INVALID")
        for label, series in samples.items():
            require(isinstance(label, str) and bool(label)
                    and isinstance(series, list) and len(series) >= MIN_REPEATS
                    and len(series) == case.get("repeats")
                    and all(_finite_positive(value) for value in series),
                    "TIMING_SAMPLES_INVALID")
            measured = statistics.median(series)
            reported = medians[label]
            require(_finite_positive(reported)
                    and math.isclose(measured, reported, rel_tol=1e-9, abs_tol=1e-9),
                    "TIMING_MEDIAN_INCONSISTENT")
        seen[case["scene"]] = case
    return seen


def verify_git_sources(receipt: dict, repository: Path) -> None:
    """Match claimed source digests to actual immutable Git commit blobs.

    The producer hashes raw checkout bytes. Python text can be materialized as
    LF or CRLF by Git; accept exactly these two newline representations, without
    applying filters or executing repository code. This proves content binding,
    not that those sources were executed or the reported timings are authentic.
    """
    revision = receipt["checkout"]["head"]

    def git(*args: str) -> bytes:
        try:
            return subprocess.run(
                # refs/replace is a local history view, not the named immutable
                # object. It must not substitute another commit/tree/blob here.
                ["git", "--no-replace-objects", "-C", str(repository), *args], capture_output=True,
                check=True, timeout=10).stdout
        except (OSError, subprocess.SubprocessError) as exc:
            raise EvidenceRejected("GIT_SOURCE_UNAVAILABLE:" + revision) from exc

    actual = git("rev-parse", "--verify", revision + "^{commit}").strip()
    require(actual == revision.encode("ascii"), "GIT_SOURCE_UNAVAILABLE:" + revision)
    for path in sorted(REQUIRED_SOURCES):
        spec = revision + ":" + path
        size = int(git("cat-file", "-s", spec))
        require(0 < size <= MAX_SOURCE_BYTES, "GIT_SOURCE_SIZE_INVALID:" + path)
        blob = git("cat-file", "blob", spec)
        require(len(blob) == size, "GIT_SOURCE_SIZE_INVALID:" + path)
        digests = {hashlib.sha256(blob).hexdigest()}
        # All admitted paths are Python source. Decode first so arbitrary binary
        # blobs cannot acquire an invented text-normalization interpretation.
        try:
            blob.decode("utf-8")
        except UnicodeError as exc:
            raise EvidenceRejected("GIT_SOURCE_ENCODING_INVALID:" + path) from exc
        lf = blob.replace(b"\r\n", b"\n")
        if b"\x00" not in lf and b"\r" not in lf:
            digests.update((hashlib.sha256(lf).hexdigest(),
                            hashlib.sha256(lf.replace(b"\n", b"\r\n")).hexdigest()))
        require(receipt["source_paths_sha256"][path] in digests,
                "GIT_SOURCE_MISMATCH:" + revision + ":" + path)


def compare(baseline: dict, candidate: dict, *, repository: Path | None = None) -> dict:
    """Compare full-draw observations; optionally verify source Git objects.

    Without a repository the API checks receipt self-consistency only and
    explicitly leaves source provenance unverified. The CLI requires Git binding.
    Neither mode independently rerenders the frames or certifies a causal gain.
    """
    before = audit(baseline)
    after = audit(candidate)
    if repository is not None:
        verify_git_sources(baseline, repository)
        verify_git_sources(candidate, repository)
    require(before.keys() == after.keys(), "SCENE_SET_CHANGED")
    for key in ("benchmark_source_sha256", "fixture_source_sha256",
                "python", "numpy", "os", "environment"):
        require(baseline[key] == candidate[key], "ENVIRONMENT_OR_HARNESS_CHANGED:" + key)
    old_sources = baseline["source_paths_sha256"]
    new_sources = candidate["source_paths_sha256"]
    require(old_sources.keys() == new_sources.keys(), "SOURCE_SET_CHANGED")
    # Different implementation hashes are allowed and displayed, never hidden.
    changed_paths = sorted(p for p in old_sources if old_sources[p] != new_sources[p])
    results = []
    for name in sorted(before):
        old, new = before[name], after[name]
        for key in ("scene_spec", "pixels", "workers", "triangles", "image_sha256",
                    "color_sha256", "depth_sha256"):
            require(old[key] == new[key], "SCENE_OR_FRAME_CHANGED:" + name + ":" + key)
        require(old.get("tile_size", 32) == new.get("tile_size", 32),
                "SCENE_OR_FRAME_CHANGED:" + name + ":tile_size")
        require(old["samples_ms"].keys() == new["samples_ms"].keys(),
                "SHADING_MODES_CHANGED:" + name)
        for mode in sorted(old["samples_ms"]):
            a = old["samples_ms"][mode]
            b = new["samples_ms"][mode]
            med_a = statistics.median(a)
            med_b = statistics.median(b)
            ratio = med_a / med_b
            require(_finite_positive(ratio), "TIMING_RATIO_INVALID")
            results.append({
                "scene": name,
                "mode": mode,
                "tile_size": old.get("tile_size", 32),
                "baseline_median_ms": med_a,
                "candidate_median_ms": med_b,
                "baseline_p95_ms": _percentile(a, .95),
                "candidate_p95_ms": _percentile(b, .95),
                "baseline_mad_ms": statistics.median(abs(x - med_a) for x in a),
                "candidate_mad_ms": statistics.median(abs(x - med_b) for x in b),
                "descriptive_ratio_baseline_over_candidate": ratio,
                "samples_baseline": len(a),
                "samples_candidate": len(b),
            })
    return {
        "protocol": PROTOCOL,
        "status": "COMPARABLE_OBSERVATIONS_NO_SPEEDUP_CERTIFICATION",
        "baseline_revision": baseline["checkout"]["head"],
        "candidate_revision": candidate["checkout"]["head"],
        "changed_tracked_source_paths": changed_paths,
        "same_source_hashes": not changed_paths,
        "measurement_scope": "full_cpu_draw",
        "source_provenance_verified": repository is not None,
        "source_provenance": ("git_commit_blobs_lf_or_crlf" if repository is not None
                              else "receipt_claims_only"),
        "source_paths_verified": sorted(REQUIRED_SOURCES) if repository is not None else [],
        "execution_provenance_verified": False,
        "full_frame_rgba_depth_parity": True,
        "frame_parity_evidence": "receipt_digest_agreement_not_independent_rerender",
        "gpu_parity_established": False,
        "independent_replay_performed": False,
        "causal_speedup_established": False,
        "note": "Separate benchmark sessions are NOT paired A/B runs. Ratios are descriptive; "
                "runner stability and independent rerender must be checked before promotion. "
                "Matching host metadata does not independently establish a shared physical host. "
                "This v1 producer measures complete draw_mesh calls, not file-to-frame E2E.",
        "results": results,
    }


def _load(path: Path) -> tuple[dict, str]:
    # Bound the read itself, including if a file grows after its size check.
    # O_NONBLOCK also prevents opening a substituted FIFO from hanging on POSIX.
    fd = os.open(path, os.O_RDONLY | getattr(os, "O_BINARY", 0)
                 | getattr(os, "O_NONBLOCK", 0))
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(stream.fileno())
        require(stat.S_ISREG(info.st_mode) and info.st_size <= MAX_RECEIPT_BYTES,
                "RECEIPT_SIZE_INVALID")
        raw = stream.read(MAX_RECEIPT_BYTES + 1)
    require(len(raw) <= MAX_RECEIPT_BYTES, "RECEIPT_SIZE_INVALID")

    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError("duplicate key")
            result[key] = value
        return result

    def reject_constant(value):
        raise ValueError("non-finite JSON constant: " + value)

    try:
        parsed = json.loads(raw, object_pairs_hook=unique_object, parse_constant=reject_constant)
    except (UnicodeError, ValueError, RecursionError) as exc:
        raise EvidenceRejected("RECEIPT_JSON_INVALID") from exc
    require(isinstance(parsed, dict), "RECEIPT_OBJECT_INVALID")
    return parsed, hashlib.sha256(raw).hexdigest()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--candidate", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--repository", type=Path, required=True,
                        help="Git repository containing both claimed source commits")
    args = parser.parse_args(argv)
    try:
        if any(args.output.resolve() == source.resolve()
               or (args.output.exists() and source.exists() and args.output.samefile(source))
               for source in (args.baseline, args.candidate)):
            parser.error("output cannot overwrite an input evidence file")
        before, before_hash = _load(args.baseline)
        after, after_hash = _load(args.candidate)
        result = compare(before, after, repository=args.repository)
        result["input_receipts_sha256"] = {"baseline": before_hash, "candidate": after_hash}
        payload = json.dumps(result, indent=2, sort_keys=True, allow_nan=False) + "\n"
        args.output.parent.mkdir(parents=True, exist_ok=True)
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", newline="\n",
                                             dir=args.output.parent, delete=False) as stream:
                temporary = Path(stream.name)
                stream.write(payload)
            os.replace(temporary, args.output)
        finally:
            if temporary is not None:
                temporary.unlink(missing_ok=True)
    except (EvidenceRejected, OSError) as exc:
        print("E2E_EVIDENCE_REJECTED:" + str(exc), file=sys.stderr)
        return 2
    print("E2E_EVIDENCE_COMPARABLE_NOT_CERTIFIED:" + str(args.output))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
