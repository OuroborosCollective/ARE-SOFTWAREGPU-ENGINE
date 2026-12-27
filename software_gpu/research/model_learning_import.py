"""Offline, read-only importer for canonical animated-model benchmark receipts."""
from __future__ import annotations

import json
from pathlib import Path

from .model_receipts import SCHEMA, STAGE_FIELDS, validate_animated_model_receipt

MAX_RECEIPT_BYTES = 50 * 1024 * 1024


def import_animated_model_receipt(source, *, case_name="animated4"):
    """Return normalized timing rows from a canonical case or benchmark report.

    This is an evidence importer only: it never opens or mutates LocalLearner's
    SQLite database and refuses legacy report files without the versioned case
    receipt instead of guessing missing bindings.
    """
    if isinstance(source, (str, Path)):
        path = Path(source)
        if not path.is_file() or path.stat().st_size > MAX_RECEIPT_BYTES:
            raise ValueError("MODEL_LEARNING_RECEIPT_MISSING_OR_TOO_LARGE")
        try:
            report = json.loads(path.read_text(encoding="utf-8"),
                                parse_constant=lambda _: (_ for _ in ()).throw(ValueError("MODEL_LEARNING_NONFINITE")))
        except (UnicodeError, json.JSONDecodeError) as exc:
            raise ValueError("MODEL_LEARNING_RECEIPT_JSON") from exc
    else:
        report = source
    if isinstance(report, dict) and report.get("schema") == SCHEMA:
        receipt = report
    else:
        if not isinstance(report, dict) or report.get("protocol") != "are.original-model-benchmark.v1":
            raise ValueError("MODEL_LEARNING_REPORT_PROTOCOL")
        cases = report.get("cases")
        if not isinstance(cases, list):
            raise ValueError("MODEL_LEARNING_CASES_MISSING")
        selected = [case for case in cases if isinstance(case, dict)
                    and case.get("name") == case_name and case.get("status") == "measured"]
        if len(selected) != 1:
            raise ValueError("MODEL_LEARNING_CASE_MISSING_OR_AMBIGUOUS")
        receipt = selected[0].get("evidence_receipt")
    if not isinstance(receipt, dict) or receipt.get("schema") is None:
        raise ValueError("MODEL_RECEIPT_SCHEMA_VERSION_MISSING")
    validate_animated_model_receipt(receipt)
    measurement = receipt["measurement"]
    timings = measurement["timings"]
    rows = []
    for frame in range(measurement["repeats"]):
        row = {
            "schema": SCHEMA,
            "case": receipt["case"],
            "frame": frame,
            "source_revision": receipt["provenance"]["source_revision"],
            "pipeline_sha256": receipt["provenance"]["pipeline_sha256"],
            "asset_manifest_sha256": receipt["assets"]["manifest_sha256"],
            "request_sha256": receipt["request"]["sha256"],
            "pose_sha256": receipt["request"]["pose_sha256"],
            "workload": receipt["workload"],
            "baseline_total_ms": timings["baseline"]["total_ms"]["raw_ms"][frame],
            "candidate_total_ms": timings["candidate"]["total_ms"]["raw_ms"][frame],
            "candidate_stages_ms": {
                field: timings["candidate"][field]["raw_ms"][frame]
                for field in STAGE_FIELDS
            },
            "hashes": receipt["measurement"]["frames"][frame]["hashes"]["candidate"],
            "counters": receipt["measurement"]["frames"][frame]["counters"]["candidate"],
            "parity": receipt["measurement"]["frames"][frame]["parity"],
        }
        rows.append(row)
    return {"schema": SCHEMA, "receipt_sha256": receipt["receipt_sha256"],
            "case": receipt["case"], "observations": rows,
            "runtime_learning_store_mutated": False}
