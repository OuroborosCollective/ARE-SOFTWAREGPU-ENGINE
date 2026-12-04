"""Bounded file transport for an authenticated operator of the learning outbox.

No network operation occurs here. The operator reads the actual destination
bytes through its authenticated connector before calling ``ack-readback``.
That trust boundary is explicit: a local filename alone proves no remote write.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import stat

from .learning_export import (
    acknowledge_batch, context_payload, export_status, prepare_batch, read_batch, write_batch,
)


MAX_TRANSPORT_BYTES = 64 * 1024 * 1024
TARGETS = ("huggingface", "google_drive", "evidenz_logbuch")


def validate_destination_history(manifest, remote_manifests):
    """Reject a restored/forked stream reusing already published event IDs.

    Callers must supply the complete manifest inventory for this stream from
    all configured destinations. A missing inventory is not proof of absence.
    Destination writes still require their own compare-and-swap or lease.
    """
    first, last = manifest["first_event_seq"], manifest["last_event_seq"]
    if not (type(first) is int and type(last) is int and 0 < first <= last):
        raise ValueError("EXPORT_MANIFEST_RANGE")
    already_present = False
    for other in remote_manifests:
        if not isinstance(other, dict) or other.get("protocol") != "are.learning-export-batch.v1":
            raise ValueError("EXPORT_REMOTE_MANIFEST_INVALID")
        if other.get("stream_id") != manifest["stream_id"]:
            continue
        left, right = other.get("first_event_seq"), other.get("last_event_seq")
        if not (type(left) is int and type(right) is int and 0 < left <= right):
            raise ValueError("EXPORT_REMOTE_MANIFEST_RANGE")
        if first <= right and left <= last:
            fields = ("batch_id", "sha256", "record_count", "first_event_seq", "last_event_seq",
                      "context_sha256", "context_bytes")
            if any(other.get(field) != manifest.get(field) for field in fields):
                raise ValueError("EXPORT_REMOTE_EVENT_ID_CONFLICT")
            already_present = True
    return {"same_batch_present": already_present, "overlapping_conflicts": 0}


def stage(database, output_dir):
    """Prepare at most one exact batch; leave sub-threshold data untouched."""
    batch = prepare_batch(database)
    result = {"protocol": "are.learning-export-stage.v1",
              "status": "waiting" if batch is None else "pending",
              "outbox": export_status(database), "files": None}
    if batch is not None:
        result["files"] = write_batch(batch, output_dir, source_path=database)
    return result


def packet(database, batch_id):
    """Return original JSONL bytes as base64, never execute anything in them."""
    batch = read_batch(database, batch_id)
    context = context_payload(database)
    if len(batch.payload) + len(context) > MAX_TRANSPORT_BYTES:
        raise ValueError("EXPORT_TRANSPORT_SIZE: use a bounded file transfer; never truncate a batch")
    if hashlib.sha256(context).hexdigest() != batch.manifest["context_sha256"]:
        raise ValueError("EXPORT_CONTEXT_HASH")
    return {"protocol": "are.learning-export-transport.v1",
            "manifest": batch.manifest,
            "encoding": "base64", "payload": base64.b64encode(batch.payload).decode("ascii"),
            "context_payload": base64.b64encode(context).decode("ascii")}


def _validate_target(target, uri, revision):
    if target not in TARGETS or not isinstance(uri, str):
        raise ValueError("EXPORT_TARGET")
    if target == "huggingface":
        if not (re.fullmatch(r"[0-9a-f]{40}", revision or "") and
                re.fullmatch(r"https://huggingface\.co/datasets/[\w.-]+/[\w.-]+/blob/"
                             r"[0-9a-f]{40}/[\w./-]+", uri)):
            raise ValueError("EXPORT_HF_PINNED_READBACK")
        if f"/blob/{revision}/" not in uri:
            raise ValueError("EXPORT_HF_REVISION_MISMATCH")
    elif target == "evidenz_logbuch":
        if not (re.fullmatch(r"[0-9a-f]{40}", revision or "") and
                re.fullmatch(r"https://github\.com/OuroborosCollective/"
                             r"[Ee]videnz-[Ll]ogbuch/blob/[0-9a-f]{40}/[\w./-]+", uri)):
            raise ValueError("EXPORT_GITHUB_PINNED_READBACK")
        if f"/blob/{revision}/" not in uri:
            raise ValueError("EXPORT_GITHUB_REVISION_MISMATCH")
    elif not (re.fullmatch(r"https://drive\.google\.com/file/d/[\w-]+(?:/view)?", uri)
              and isinstance(revision, str) and revision.strip()):
        raise ValueError("EXPORT_DRIVE_FILE_REVISION")


def acknowledge_readback(database, batch_id, readback_path, *, target, uri,
                         revision, private, connector_readback, context_readback_path=None,
                         context_uri=None, context_revision=None):
    """Validate complete returned bytes plus explicit authenticated provenance.

    ``connector_readback`` and ``private`` are assertions by the authenticated
    caller, not claims independently established by this offline function.
    Acknowledgement preserves that provenance together with the verified bytes.
    """
    if private is not True or connector_readback is not True:
        raise ValueError("EXPORT_REMOTE_PRIVATE_READBACK_REQUIRED")
    _validate_target(target, uri, revision)
    _validate_target(target, context_uri, context_revision)
    batch = read_batch(database, batch_id)
    source = Path(readback_path).resolve(strict=True)
    if source.samefile(Path(database)):
        raise ValueError("EXPORT_READBACK_SOURCE_ALIAS")
    if (not stat.S_ISREG(source.stat().st_mode) or source.stat().st_size != len(batch.payload)
            or source.stat().st_size > MAX_TRANSPORT_BYTES):
        raise ValueError("EXPORT_READBACK_SIZE")
    with source.open("rb") as handle:
        payload = handle.read(len(batch.payload) + 1)
    digest = hashlib.sha256(payload).hexdigest()
    if digest != batch.sha256 or payload != batch.payload:
        raise ValueError("EXPORT_READBACK_BYTES")
    # Equal canonical bytes bind the complete record identities and ordering,
    # including duplicate identities being prohibited by the outbox producer.
    lines = payload.splitlines()
    if len(lines) != 1500 or batch.record_count != 1500:
        raise ValueError("EXPORT_READBACK_RECORD_COUNT")
    for line in lines:
        if not isinstance(json.loads(line), dict):
            raise ValueError("EXPORT_READBACK_RECORD")
    if context_readback_path is None:
        raise ValueError("EXPORT_CONTEXT_READBACK_REQUIRED")
    context_source = Path(context_readback_path).resolve(strict=True)
    if context_source.samefile(Path(database)) or context_source.samefile(source):
        raise ValueError("EXPORT_CONTEXT_READBACK_ALIAS")
    expected_context = context_payload(database)
    if (not stat.S_ISREG(context_source.stat().st_mode)
            or context_source.stat().st_size != len(expected_context)
            or len(expected_context) + len(payload) > MAX_TRANSPORT_BYTES):
        raise ValueError("EXPORT_CONTEXT_READBACK_SIZE")
    with context_source.open("rb") as handle:
        returned_context = handle.read(len(expected_context) + 1)
    context_digest = hashlib.sha256(returned_context).hexdigest()
    if (returned_context != expected_context
            or context_digest != batch.manifest["context_sha256"]):
        raise ValueError("EXPORT_CONTEXT_READBACK_BYTES")
    receipt = {"protocol": "are.learning-export-delivery.v1",
               "batch_id": batch.batch_id, "sha256": digest,
               "bytes": len(payload), "record_count": len(lines),
               "target": target, "uri": uri, "revision": revision,
               "private": True, "readback_verified": True,
               "context_sha256": context_digest, "context_bytes": len(returned_context),
               "context_uri": context_uri, "context_revision": context_revision,
               "provenance": "authenticated-connector-full-byte-readback",
               "provenance_asserted_by_operator": True}
    return acknowledge_batch(database, batch_id, digest, receipt)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("stage", "status", "packet", "ack-readback"))
    parser.add_argument("--db", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path)
    parser.add_argument("--batch-id")
    parser.add_argument("--readback", type=Path)
    parser.add_argument("--context-readback", type=Path)
    parser.add_argument("--target", choices=TARGETS)
    parser.add_argument("--uri")
    parser.add_argument("--revision")
    parser.add_argument("--context-uri")
    parser.add_argument("--context-revision")
    parser.add_argument("--verified-private-connector-readback", action="store_true")
    args = parser.parse_args(argv)
    if args.action == "status":
        result = export_status(args.db)
    elif args.action == "stage":
        if not args.output_dir:
            parser.error("stage requires --output-dir")
        result = stage(args.db, args.output_dir)
    elif args.action == "packet":
        if not args.batch_id:
            parser.error("packet requires --batch-id")
        result = packet(args.db, args.batch_id)
    else:
        if not all((args.batch_id, args.readback, args.context_readback, args.target, args.uri, args.revision,
                    args.context_uri, args.context_revision,
                    args.verified_private_connector_readback)):
            parser.error("ack-readback requires a batch and verified private connector bytes/provenance")
        result = acknowledge_readback(
            args.db, args.batch_id, args.readback, target=args.target, uri=args.uri,
            revision=args.revision, private=True, connector_readback=True,
            context_readback_path=args.context_readback, context_uri=args.context_uri,
            context_revision=args.context_revision)
    print(json.dumps(result, sort_keys=True, allow_nan=False))


if __name__ == "__main__":
    main()
