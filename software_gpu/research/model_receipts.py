"""Canonical schema and fail-closed validator for animated model benchmark evidence."""
from __future__ import annotations

import hashlib
import json
import math
import statistics

SCHEMA = "are.animated-model-benchmark-receipt.v1"
TIMING_FIELDS = (
    "total_ms", "geometry_ms", "render_ms", "cpu_ms", "animated_pose_ms",
    "static_pose_ms", "triangle_prepare_ms", "handoff_ms", "render_setup_ms",
    "rasterization_ms", "msaa_ms", "aa_ms", "scheduler_binning_ms",
    "frame_total_ms", "render_setup_worker_work_ms",
    "rasterization_worker_work_ms", "msaa_worker_work_ms", "aa_worker_work_ms",
)
STAGE_FIELDS = TIMING_FIELDS[4:]
COUNTER_FIELDS = ("sample_writes", "shaded_samples", "texture_sample_calls")
HASH_FIELDS = ("rgba_sha256", "resolved_sha256", "depth_sha256")


def canonical_bytes(value):
    return json.dumps(value, sort_keys=True, ensure_ascii=False, allow_nan=False,
                      separators=(",", ":")).encode("utf-8")


def sha256_bytes(value):
    return hashlib.sha256(value).hexdigest()


def _is_sha(value):
    return (isinstance(value, str) and len(value) == 64
            and all(ch in "0123456789abcdef" for ch in value))


def _revision(value):
    return (isinstance(value, str) and len(value) == 40
            and all(ch in "0123456789abcdef" for ch in value))


def _number(value, field):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError("MODEL_RECEIPT_NUMBER:" + field)
    value = float(value)
    if not math.isfinite(value) or value < 0:
        raise ValueError("MODEL_RECEIPT_NUMBER:" + field)
    return value


def _percentile(values, q):
    ordered = sorted(values)
    index = (len(ordered) - 1) * q
    low = int(index)
    return ordered[low] + (ordered[min(low + 1, len(ordered) - 1)] - ordered[low]) * (index - low)


def _series(values):
    checked = [_number(v, "sample_ms") for v in values]
    if not checked:
        raise ValueError("MODEL_RECEIPT_RAW_TIMINGS_REQUIRED")
    return {
        "raw_ms": checked,
        "median_ms": statistics.median(checked),
        "p95_ms": _percentile(checked, .95),
        "maximum_ms": max(checked),
    }


def build_animated_model_receipt(*, case_name, source_revision, source_sha256,
                                  build_receipt, asset_manifest_sha256, assets,
                                  input_metadata, native_receipt, config):
    """Create one canonical case receipt from the native paired benchmark output."""
    if native_receipt.get("full_buffer_parity") is not True:
        raise ValueError("MODEL_RECEIPT_PARITY_REQUIRED")
    repeats = native_receipt.get("repeats")
    if type(repeats) is not int or repeats < 1:
        raise ValueError("MODEL_RECEIPT_REPEAT_COUNT")
    if not _revision(source_revision):
        raise ValueError("MODEL_RECEIPT_SOURCE_REVISION")
    if not _is_sha(asset_manifest_sha256):
        raise ValueError("MODEL_RECEIPT_ASSET_MANIFEST_HASH")
    if not isinstance(source_sha256, dict) or not source_sha256 or any(
            not isinstance(name, str) or not _is_sha(digest)
            for name, digest in source_sha256.items()):
        raise ValueError("MODEL_RECEIPT_IMPLEMENTATION_HASHES")
    binary_sha = build_receipt.get("binary_sha256")
    build_sources = build_receipt.get("source_sha256")
    if not _is_sha(binary_sha) or not isinstance(build_sources, dict) or not build_sources or any(
            not isinstance(name, str) or not _is_sha(digest) for name, digest in build_sources.items()):
        raise ValueError("MODEL_RECEIPT_BUILD_BINDING")
    request_sha = input_metadata.get("sha256")
    if not _is_sha(request_sha):
        raise ValueError("MODEL_RECEIPT_REQUEST_HASH")
    if not isinstance(assets, list) or not assets or any(
            not isinstance(item, dict) or not isinstance(item.get("alias"), str)
            or not _is_sha(item.get("sha256")) for item in assets):
        raise ValueError("MODEL_RECEIPT_ASSET_HASHES")

    per_pair_order = [["baseline", "candidate"] if i % 2 == 0
                      else ["candidate", "baseline"] for i in range(repeats)]
    workload = {
        "pixels": input_metadata.get("pixels"), "resolution": [input_metadata.get("pixels"), input_metadata.get("pixels")],
        "tile": input_metadata.get("tile"), "workers": native_receipt.get("workers"),
        "repeats": repeats, "warmups_per_variant": native_receipt.get("warmups"),
        "triangles": native_receipt.get("triangles"), "vertices": native_receipt.get("vertices"),
        "models": native_receipt.get("models"), "materials": native_receipt.get("materials", 0),
        "textures": native_receipt.get("textures", 0), "projection": native_receipt.get("projection"),
        "render_profile": native_receipt.get("render_profile"),
        "lighting_profile": native_receipt.get("lighting_profile", "legacy"),
        "policy": native_receipt.get("policy"), "times": input_metadata.get("times"),
        "camera": input_metadata.get("camera"), "benchmark_config": config,
    }
    required_workload = ("pixels", "resolution", "tile", "workers", "repeats", "warmups_per_variant",
                         "triangles", "vertices", "models", "materials", "textures", "projection",
                         "render_profile", "lighting_profile", "policy", "times", "camera", "benchmark_config")
    if any(workload.get(field) is None for field in required_workload):
        raise ValueError("MODEL_RECEIPT_WORKLOAD_MISSING")

    pose_material = {"times": input_metadata.get("times"), "instances": input_metadata.get("instances")}
    if not isinstance(pose_material["times"], list) or not isinstance(pose_material["instances"], list):
        raise ValueError("MODEL_RECEIPT_POSE_BINDING")
    pose_sha = sha256_bytes(canonical_bytes(pose_material))
    pipeline_material = {
        "source_revision": source_revision, "source_sha256": source_sha256,
        "native_source_sha256": build_sources, "binary_sha256": binary_sha,
        "compiler": build_receipt.get("compiler"), "flags": build_receipt.get("flags"),
        "workload": workload,
    }
    pipeline_sha = sha256_bytes(canonical_bytes(pipeline_material))

    timing = {}
    for side in ("baseline", "candidate"):
        side_series = {}
        for field in TIMING_FIELDS[:4]:
            values = native_receipt.get(side + "_" + field)
            if not isinstance(values, list) or len(values) != repeats:
                raise ValueError("MODEL_RECEIPT_RAW_TIMINGS_REQUIRED:" + side + "." + field)
            side_series[field] = _series(values)
        frames = native_receipt.get(side + "_frame_timings")
        if not isinstance(frames, list) or len(frames) != repeats:
            raise ValueError("MODEL_RECEIPT_STAGE_TIMINGS_REQUIRED:" + side)
        for field in STAGE_FIELDS:
            values = [frame.get(field) for frame in frames if isinstance(frame, dict)]
            if len(values) != repeats:
                raise ValueError("MODEL_RECEIPT_STAGE_TIMINGS_REQUIRED:" + side + "." + field)
            side_series[field] = _series(values)
        timing[side] = side_series

    baseline_hashes = native_receipt.get("baseline_frame_hashes")
    candidate_hashes = native_receipt.get("candidate_frame_hashes")
    baseline_frames = native_receipt.get("baseline_frame_timings")
    candidate_frames = native_receipt.get("candidate_frame_timings")
    if any(not isinstance(v, list) or len(v) != repeats for v in
           (baseline_hashes, candidate_hashes, baseline_frames, candidate_frames)):
        raise ValueError("MODEL_RECEIPT_FRAME_BINDING_REQUIRED")
    frame_evidence = []
    for index, (bh, ch, bf, cf) in enumerate(zip(baseline_hashes, candidate_hashes,
                                                  baseline_frames, candidate_frames)):
        if (not isinstance(bh, dict) or not isinstance(ch, dict)
                or bh.get("frame") != index or ch.get("frame") != index
                or bh.get("full_buffer_parity") is not True or ch.get("full_buffer_parity") is not True
                or any(not _is_sha(bh.get(key)) or not _is_sha(ch.get(key)) for key in HASH_FIELDS)
                or any(bh[key] != ch[key] for key in HASH_FIELDS)):
            raise ValueError("MODEL_RECEIPT_FRAME_HASH_PARITY")
        counters = {}
        for side, frame in (("baseline", bf), ("candidate", cf)):
            if not isinstance(frame, dict):
                raise ValueError("MODEL_RECEIPT_COUNTERS_REQUIRED")
            counters[side] = {}
            for key in COUNTER_FIELDS:
                value = frame.get(key)
                if type(value) is not int or value < 0:
                    raise ValueError("MODEL_RECEIPT_COUNTERS_REQUIRED:" + key)
                counters[side][key] = value
            if (counters[side]["shaded_samples"] > counters[side]["sample_writes"]
                    or counters[side]["texture_sample_calls"] > 5 * counters[side]["shaded_samples"]):
                raise ValueError("MODEL_RECEIPT_COUNTERS_INCONSISTENT")
        if counters["baseline"] != counters["candidate"]:
            raise ValueError("MODEL_RECEIPT_COUNTER_PARITY")
        frame_evidence.append({
            "frame": index,
            "hashes": {"baseline": {key: bh[key] for key in HASH_FIELDS},
                       "candidate": {key: ch[key] for key in HASH_FIELDS}},
            "parity": {"rgba": True, "resolved_rgba": True, "depth": True},
            "counters": counters,
        })

    receipt = {
        "schema": SCHEMA, "case": case_name,
        "provenance": {
            "source_revision": source_revision,
            "implementation_source_sha256": source_sha256,
            "native_source_sha256": build_sources,
            "binary_sha256": binary_sha,
            "build_receipt_sha256": sha256_bytes(canonical_bytes(build_receipt)),
            "pipeline_sha256": pipeline_sha, "pipeline_material": pipeline_material,
        },
        "assets": {"manifest_sha256": asset_manifest_sha256, "files": assets},
        "request": {"sha256": request_sha, "pose_sha256": pose_sha, "pose_material": pose_material},
        "workload": workload,
        "measurement": {
            "warmups_per_variant": native_receipt.get("warmups"),
            "repeats": repeats, "seed": None, "seed_semantics": "not-used; fixed reference timestamps",
            "order": {"policy": "alternating-baseline-candidate", "per_pair": per_pair_order},
            "timing_clock": native_receipt.get("stage_timing_clock"),
            "timing_semantics": native_receipt.get("stage_timing_semantics"),
            "timings": timing, "frames": frame_evidence,
        },
        "backends": {
            "native_cpu": {"status": "executed", "hardware_gpu_submitted": False,
                            "python_in_runtime": False},
            "vulkan_command_buffer": {"status": "not_exercised", "submitted": False},
            "vulkan_icd": {"status": "not_probed", "available": None},
        },
    }
    receipt["receipt_sha256"] = sha256_bytes(canonical_bytes(receipt))
    validate_animated_model_receipt(receipt)
    return receipt


def validate_animated_model_receipt(receipt):
    """Validate schema, all required evidence bindings, raw series, hashes and parity."""
    if not isinstance(receipt, dict):
        raise ValueError("MODEL_RECEIPT_SCHEMA_INVALID")
    schema = receipt.get("schema")
    if schema is None:
        raise ValueError("MODEL_RECEIPT_SCHEMA_VERSION_MISSING")
    if schema != SCHEMA:
        raise ValueError("MODEL_RECEIPT_SCHEMA_VERSION_UNSUPPORTED:" + str(schema))
    supplied_sha = receipt.get("receipt_sha256")
    payload = dict(receipt)
    payload.pop("receipt_sha256", None)
    if not _is_sha(supplied_sha) or sha256_bytes(canonical_bytes(payload)) != supplied_sha:
        raise ValueError("MODEL_RECEIPT_SELF_HASH_MISMATCH")
    provenance = receipt.get("provenance")
    if not isinstance(provenance, dict) or not _revision(provenance.get("source_revision")):
        raise ValueError("MODEL_RECEIPT_SOURCE_REVISION")
    for field in ("binary_sha256", "build_receipt_sha256", "pipeline_sha256"):
        if not _is_sha(provenance.get(field)):
            raise ValueError("MODEL_RECEIPT_HASH_BINDING_MISSING:" + field)
    for field in ("implementation_source_sha256", "native_source_sha256"):
        values = provenance.get(field)
        if not isinstance(values, dict) or not values or any(not _is_sha(v) for v in values.values()):
            raise ValueError("MODEL_RECEIPT_HASH_BINDING_MISSING:" + field)
    material = provenance.get("pipeline_material")
    if not isinstance(material, dict) or sha256_bytes(canonical_bytes(material)) != provenance["pipeline_sha256"]:
        raise ValueError("MODEL_RECEIPT_PIPELINE_HASH_MISMATCH")
    if (material.get("source_revision") != provenance["source_revision"]
            or material.get("source_sha256") != provenance.get("implementation_source_sha256")
            or material.get("native_source_sha256") != provenance.get("native_source_sha256")
            or material.get("binary_sha256") != provenance.get("binary_sha256")):
        raise ValueError("MODEL_RECEIPT_PIPELINE_BINDING_MISMATCH")
    assets = receipt.get("assets")
    if (not isinstance(assets, dict) or not _is_sha(assets.get("manifest_sha256"))
            or not isinstance(assets.get("files"), list) or not assets["files"]
            or any(not isinstance(a, dict) or not isinstance(a.get("alias"), str)
                   or not _is_sha(a.get("sha256")) for a in assets["files"])):
        raise ValueError("MODEL_RECEIPT_ASSET_HASHES_REQUIRED")
    request = receipt.get("request")
    if not isinstance(request, dict) or not _is_sha(request.get("sha256")) or not _is_sha(request.get("pose_sha256")):
        raise ValueError("MODEL_RECEIPT_REQUEST_POSE_HASHES_REQUIRED")
    if sha256_bytes(canonical_bytes(request.get("pose_material"))) != request["pose_sha256"]:
        raise ValueError("MODEL_RECEIPT_POSE_HASH_MISMATCH")
    asset_hashes = {item["sha256"] for item in assets["files"]}
    pose_instances = request["pose_material"].get("instances") if isinstance(request.get("pose_material"), dict) else None
    if (not isinstance(pose_instances, list) or not pose_instances
            or any(not isinstance(instance, dict) or instance.get("source") not in asset_hashes
                   for instance in pose_instances)):
        raise ValueError("MODEL_RECEIPT_POSE_ASSET_BINDING_MISMATCH")
    workload = receipt.get("workload")
    if not isinstance(workload, dict):
        raise ValueError("MODEL_RECEIPT_WORKLOAD_MISSING")
    for field, minimum in (("pixels", 2), ("tile", 1), ("workers", 1), ("repeats", 1),
                           ("warmups_per_variant", 0), ("triangles", 1), ("vertices", 1),
                           ("models", 1), ("materials", 0), ("textures", 0)):
        if type(workload.get(field)) is not int or workload[field] < minimum:
            raise ValueError("MODEL_RECEIPT_WORKLOAD_INVALID:" + field)
    if (workload.get("resolution") != [workload["pixels"], workload["pixels"]]
            or workload.get("projection") not in ("orthographic", "perspective")
            or workload.get("render_profile") not in ("pbr", "diagnostic")
            or not isinstance(workload.get("lighting_profile"), str)
            or not isinstance(workload.get("policy"), str)
            or not isinstance(workload.get("camera"), dict)
            or not isinstance(workload.get("benchmark_config"), dict)
            or not isinstance(workload.get("times"), list) or not workload["times"]
            or any(isinstance(t, bool) or not isinstance(t, (int, float))
                   or not math.isfinite(t) or t < 0 for t in workload["times"])):
        raise ValueError("MODEL_RECEIPT_WORKLOAD_INVALID")
    if (not isinstance(request.get("pose_material"), dict)
            or request["pose_material"].get("times") != workload.get("times")):
        raise ValueError("MODEL_RECEIPT_POSE_WORKLOAD_MISMATCH")
    measurement = receipt.get("measurement")
    if not isinstance(measurement, dict) or type(measurement.get("repeats")) is not int or measurement["repeats"] < 1:
        raise ValueError("MODEL_RECEIPT_MEASUREMENT_MISSING")
    repeats = measurement["repeats"]
    if (measurement.get("warmups_per_variant") != workload.get("warmups_per_variant")
            or workload.get("repeats") != repeats):
        raise ValueError("MODEL_RECEIPT_WARMUP_MISMATCH")
    if (measurement.get("seed", object()) is not None
            or measurement.get("seed_semantics") != "not-used; fixed reference timestamps"):
        raise ValueError("MODEL_RECEIPT_SEED_SEMANTICS_MISSING")
    order = measurement.get("order")
    expected_order = [["baseline", "candidate"] if i % 2 == 0 else ["candidate", "baseline"]
                      for i in range(repeats)]
    if (not isinstance(order, dict) or order.get("policy") != "alternating-baseline-candidate"
            or order.get("per_pair") != expected_order):
        raise ValueError("MODEL_RECEIPT_ORDER_MISMATCH")
    if (not isinstance(measurement.get("timing_clock"), str) or not measurement["timing_clock"]
            or not isinstance(measurement.get("timing_semantics"), str) or not measurement["timing_semantics"]):
        raise ValueError("MODEL_RECEIPT_TIMING_SEMANTICS_REQUIRED")
    timing = measurement.get("timings")
    if not isinstance(timing, dict):
        raise ValueError("MODEL_RECEIPT_RAW_TIMINGS_REQUIRED")
    for side in ("baseline", "candidate"):
        series_group = timing.get(side)
        if not isinstance(series_group, dict) or set(series_group) != set(TIMING_FIELDS):
            raise ValueError("MODEL_RECEIPT_RAW_TIMINGS_REQUIRED:" + side)
        for field, series in series_group.items():
            if not isinstance(series, dict) or not isinstance(series.get("raw_ms"), list) or len(series["raw_ms"]) != repeats:
                raise ValueError("MODEL_RECEIPT_RAW_TIMINGS_REQUIRED:" + side + "." + field)
            checked = [_number(v, field) for v in series["raw_ms"]]
            for stat, expected in (("median_ms", statistics.median(checked)),
                                   ("p95_ms", _percentile(checked, .95)),
                                   ("maximum_ms", max(checked))):
                actual = _number(series.get(stat), stat)
                if not math.isclose(actual, expected, rel_tol=1e-12, abs_tol=1e-12):
                    raise ValueError("MODEL_RECEIPT_STAT_MISMATCH:" + side + "." + field + "." + stat)
        if any(not math.isclose(timing[side]["frame_total_ms"]["raw_ms"][i],
                                timing[side]["total_ms"]["raw_ms"][i], rel_tol=0, abs_tol=1e-9)
               for i in range(repeats)):
            raise ValueError("MODEL_RECEIPT_FRAME_TOTAL_MISMATCH:" + side)
    frames = measurement.get("frames")
    if not isinstance(frames, list) or len(frames) != repeats:
        raise ValueError("MODEL_RECEIPT_FRAME_BINDING_REQUIRED")
    for index, frame in enumerate(frames):
        if not isinstance(frame, dict) or frame.get("frame") != index:
            raise ValueError("MODEL_RECEIPT_FRAME_BINDING_REQUIRED")
        parity = frame.get("parity")
        if not isinstance(parity, dict) or any(parity.get(key) is not True for key in ("rgba", "resolved_rgba", "depth")):
            raise ValueError("MODEL_RECEIPT_PARITY_REQUIRED")
        hashes = frame.get("hashes")
        if not isinstance(hashes, dict):
            raise ValueError("MODEL_RECEIPT_FRAME_HASHES_REQUIRED")
        for key in ("baseline", "candidate"):
            values = hashes.get(key)
            if not isinstance(values, dict) or any(not _is_sha(values.get(field)) for field in HASH_FIELDS):
                raise ValueError("MODEL_RECEIPT_FRAME_HASHES_REQUIRED")
        if any(hashes["baseline"][field] != hashes["candidate"][field] for field in HASH_FIELDS):
            raise ValueError("MODEL_RECEIPT_HASH_PARITY_REQUIRED")
        counters = frame.get("counters")
        if not isinstance(counters, dict) or not isinstance(counters.get("baseline"), dict) or not isinstance(counters.get("candidate"), dict):
            raise ValueError("MODEL_RECEIPT_COUNTERS_REQUIRED")
        for side in ("baseline", "candidate"):
            values = counters[side]
            if any(type(values.get(key)) is not int or values[key] < 0 for key in COUNTER_FIELDS):
                raise ValueError("MODEL_RECEIPT_COUNTERS_REQUIRED")
            if (values["shaded_samples"] > values["sample_writes"]
                    or values["texture_sample_calls"] > 5 * values["shaded_samples"]):
                raise ValueError("MODEL_RECEIPT_COUNTERS_INCONSISTENT")
        if counters["baseline"] != counters["candidate"]:
            raise ValueError("MODEL_RECEIPT_COUNTER_PARITY")
    backends = receipt.get("backends")
    if not isinstance(backends, dict):
        raise ValueError("MODEL_RECEIPT_BACKEND_STATUS_REQUIRED")
    cpu, command_buffer, icd = (backends.get("native_cpu"), backends.get("vulkan_command_buffer"), backends.get("vulkan_icd"))
    if (not isinstance(cpu, dict) or cpu.get("status") != "executed"
            or cpu.get("hardware_gpu_submitted") is not False or cpu.get("python_in_runtime") is not False
            or not isinstance(command_buffer, dict) or command_buffer.get("status") != "not_exercised"
            or command_buffer.get("submitted") is not False or not isinstance(icd, dict)
            or icd.get("status") != "not_probed" or icd.get("available") is not None):
        raise ValueError("MODEL_RECEIPT_BACKEND_STATUS_INVALID")
    return receipt
