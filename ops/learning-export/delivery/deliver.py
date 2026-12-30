"""Deliver staged ARE learning batches (owner order 2026-12-13): Hugging Face first, Google Drive second.

The stage service (are-learning-export-stage) writes each exact 1,500-record batch, its manifest and the stream context
into export-staging without any network access. This step uploads them in one commit to the private dataset
Thorsu/are-softwaregpu-learning, reads every file back byte for byte at the pinned commit, and only then acknowledges a
pending batch through the bridge's own ack-readback (target huggingface, pinned blob URI). If Hugging Face fails, the
Google Drive delivery is attempted; it needs a configured Drive credential and reports DRIVE_NOT_CONFIGURED until then.
A batch is never acknowledged without a verified readback. Receipts go to export-receipts/.

Review of PR #398 (2026-12-14):
- Only batches selected for delivery (no receipt, pending or --backfill) are read and checked, so a damaged completed
  batch cannot block newer ones. A damaged selected batch is refused, the others still go.
- The dataset must be private before the upload and again at acknowledgement; otherwise the batch stays pending.
- Before writing, the stream's complete manifest inventory is read at a pinned head and checked with the bridge's
  validate_destination_history. The commit names that head as its parent (compare-and-swap), and a batch already at
  the destination is reused instead of committed again.

Usage: deliver.py [--backfill]   (--backfill also uploads batches that are already acknowledged elsewhere)
"""
import argparse
import hashlib
import re
from functools import partial
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
from pathlib import Path

from huggingface_hub import CommitOperationAdd, HfApi, hf_hub_download

REPO = "Thorsu/are-softwaregpu-learning"
STATE = Path("/var/lib/unityarpg/.local/state/are-softwaregpu")
DB = STATE / "learning-v1.sqlite3"
STAGING = STATE / "export-staging"
RECEIPTS = STATE / "export-receipts"
TOKEN = Path(os.environ.get("ARE_HF_TOKEN_FILE", "/var/lib/unityarpg/.config/are-export/hf_token"))
BRIDGE_PY = "/opt/are-media/learning-current/venv/bin/python"
BRIDGE_CWD = "/opt/are-learning-export/current"
HISTORY = ("import json, sys\nfrom software_gpu.training.export_bridge import validate_typed_destination_history\n"
           "data = json.load(sys.stdin)\nprint(json.dumps(validate_typed_destination_history(data['manifest'], data['remote'])))\n")


def batch_states():
    conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    try:
        return dict(conn.execute("SELECT batch_id, state FROM are_learning_export_batches_v1").fetchall())
    finally:
        conn.close()


def staged():
    """Batch IDs in the staging folder, by file name only. Nothing is read or checked here."""
    for manifest_path in sorted(STAGING.glob("*.manifest.json")):
        yield manifest_path.name[:-len(".manifest.json")]


def staged_files(batch_id):
    return {"batch": STAGING / f"{batch_id}.jsonl", "manifest": STAGING / f"{batch_id}.manifest.json",
            "context": STAGING / f"{batch_id.split('-', 1)[0]}.context.json"}


def load_staged(batch_id):
    """Read and check one selected batch: manifest identity, batch bytes, context bytes."""
    files = staged_files(batch_id)
    manifest = json.loads(files["manifest"].read_text())
    if manifest.get("batch_id") != batch_id or files["context"].name != f"{manifest['stream_id']}.context.json":
        raise RuntimeError("STAGED_MANIFEST_ID " + batch_id)
    data = files["batch"].read_bytes()
    if hashlib.sha256(data).hexdigest() != manifest["sha256"] or len(data) != manifest["bytes"]:
        raise RuntimeError("STAGED_BATCH_BYTES " + batch_id)
    if hashlib.sha256(files["context"].read_bytes()).hexdigest() != manifest["context_sha256"]:
        raise RuntimeError("STAGED_CONTEXT_BYTES " + batch_id)
    return manifest, files


def destination_history(manifest, remote_manifests):
    """The bridge's own validate_destination_history, run in the engine's interpreter (it needs the engine package)."""
    out = subprocess.run([BRIDGE_PY, "-c", HISTORY], cwd=BRIDGE_CWD, capture_output=True, text=True, timeout=120,
                         input=json.dumps({"manifest": manifest, "remote": remote_manifests}),
                         env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "ARE_LEARNING_DB": "off"})
    if out.returncode != 0:
        raise ValueError("DESTINATION_HISTORY " + out.stderr.strip()[-400:])
    return json.loads(out.stdout)


QA_PROTOCOL = "are.worldforge.qa-export-batch.v1"
QA_STAGE = "worldforge-qa-v1"
QA_REMOTE = "worldforge-qa"


def remote_base(manifest):
    protocol = manifest.get("protocol")
    if protocol == QA_PROTOCOL and manifest.get("fixture_only") is False:
        return f"{QA_REMOTE}/data/{manifest['stream_id']}"
    if protocol == "are.learning-export-batch.v1":
        return f"data/{manifest['stream_id']}"
    raise ValueError("UNSUPPORTED_EXPORT_PROTOCOL")


def to_huggingface(manifest, files, workdir, *, lease_check=None):
    base = remote_base(manifest)
    qa = manifest["protocol"] == QA_PROTOCOL
    if qa and lease_check is None:
        raise ValueError("QA_LEASE_REQUIRED")
    token = TOKEN.read_text().strip()
    # Pin the official endpoint for the typed lane; ignore an arbitrary HF_ENDPOINT.
    api = HfApi(token=token, endpoint="https://huggingface.co") if qa else HfApi(token=token)
    download = partial(hf_hub_download, endpoint="https://huggingface.co") if qa else hf_hub_download

    def private_head():
        info = api.repo_info(REPO, repo_type="dataset")
        if info.private is not True:
            raise RuntimeError("HF_DATASET_NOT_PRIVATE")
        if qa and (getattr(info,"id",None) != REPO or not re.fullmatch(r"[0-9a-f]{40}",info.sha or "")):
            raise RuntimeError("QA_HF_DATASET_ID_OR_HEAD")
        return info.sha
    head = private_head()
    remote = {role: f"{base}/{path.name}" for role, path in files.items()}
    present = set(api.list_repo_files(REPO, repo_type="dataset", revision=head))
    inventory = []
    for name in sorted(n for n in present if n.startswith(base + "/") and n.endswith(".manifest.json")):
        local = download(REPO, name, repo_type="dataset", revision=head, token=token,
                                local_dir=workdir / "inventory")
        inventory.append(json.loads(Path(local).read_bytes()))
    history = destination_history(manifest, inventory)
    if qa:
        # Validate even a partial prior attempt before writing a missing role.
        # CAS plus exact byte comparison prevents overwriting conflicting objects.
        for role, path in files.items():
            if remote[role] in present:
                local = Path(download(REPO, remote[role], repo_type="dataset", revision=head,
                                             token=token, local_dir=workdir / ("existing-" + role)))
                if local.read_bytes() != path.read_bytes():
                    raise RuntimeError("QA_REMOTE_EXISTING_BYTES")
    if history.get("same_batch_present") and set(remote.values()) <= present:
        revision = head  # the same batch is already there: reuse it, the readback below still checks every byte
    else:
        if qa:
            lease_check()
        commit = api.create_commit(
            repo_id=REPO, repo_type="dataset", parent_commit=head,
            operations=[CommitOperationAdd(path_in_repo=remote[role], path_or_fileobj=str(path))
                        for role, path in files.items() if not qa or remote[role] not in present],
            commit_message=f"ARE learning batch {manifest['first_event_seq']}-{manifest['last_event_seq']} "
                           f"({manifest['record_count']} records)")
        revision = commit.oid
    if qa and not re.fullmatch(r"[0-9a-f]{40}",revision or ""):
        raise RuntimeError("QA_HF_COMMIT_ID")
    readback = {}
    for role, path in files.items():
        local = Path(download(REPO, remote[role], repo_type="dataset", revision=revision, token=token,
                                     local_dir=workdir / role))
        if local.read_bytes() != path.read_bytes():
            raise RuntimeError("HF_READBACK_BYTES " + remote[role])
        readback[role] = local
    uri = {role: f"https://huggingface.co/datasets/{REPO}/blob/{revision}/{remote[role]}" for role in remote}

    def still_private():
        current = api.repo_info(REPO, repo_type="dataset")
        return current.private is True and (not qa or getattr(current,"id",None)==REPO)
    return {"target": "huggingface", "revision": revision, "uri": uri, "readback": readback,
            "still_private": still_private}


def to_google_drive(manifest, files, workdir):
    raise RuntimeError("DRIVE_NOT_CONFIGURED: no Google Drive credential on this server yet")


def acknowledge(manifest, delivery):
    if not delivery["still_private"]():  # checked at acknowledgement time: a visibility change keeps the batch pending
        raise RuntimeError("DESTINATION_NOT_PRIVATE")
    command = [BRIDGE_PY, "-m", "software_gpu.training.export_bridge", "ack-readback", "--db", str(DB),
               "--batch-id", manifest["batch_id"], "--readback", str(delivery["readback"]["batch"]),
               "--context-readback", str(delivery["readback"]["context"]), "--target", delivery["target"],
               "--uri", delivery["uri"]["batch"], "--revision", delivery["revision"],
               "--context-uri", delivery["uri"]["context"], "--context-revision", delivery["revision"],
               "--verified-private-connector-readback"]
    if manifest.get("protocol") == QA_PROTOCOL:
        command.extend(["--lane", "worldforge-qa", "--manifest-readback", str(delivery["readback"]["manifest"]),
                        "--manifest-uri", delivery["uri"]["manifest"], "--manifest-revision", delivery["revision"]])
    result = subprocess.run(command, cwd=BRIDGE_CWD, capture_output=True, text=True,
                            env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})
    if result.returncode != 0:
        raise RuntimeError("ACK_FAILED " + result.stderr.strip()[-400:])
    return json.loads(result.stdout)


def targets():
    """The delivery order (owner 2026-12-13): Hugging Face first, Google Drive second. Tests replace this list."""
    return (to_huggingface, to_google_drive)


def qa_lease(batch_id, action, token=None):
    # Token stays in process memory/stdin, never command-line arguments/logs.
    code = ("import json,sys; from pathlib import Path; "
            "from software_gpu.training.export_lease import lease; "
            "a=json.load(sys.stdin); print(json.dumps(lease(Path(a['db']),Path(a['lease_db']),"
            "a['batch'], action=a['action'], token=a['token'], ttl_seconds=1200, lane='worldforge-qa')))")
    data = {"db": str(DB), "lease_db": str(STATE / "export-delivery-lease.sqlite3"),
            "batch": batch_id, "action": action, "token": token}
    result = subprocess.run([BRIDGE_PY, "-c", code], cwd=BRIDGE_CWD, capture_output=True,
                            text=True, timeout=30, input=json.dumps(data))
    if result.returncode:
        raise RuntimeError("QA_LEASE_FAILED")
    return json.loads(result.stdout)


def deliver_qa_pending():
    # Separate typed partition of the SAME private dataset; no fixture paths,
    # no fallback after an ambiguous commit, no v1 acknowledgement mutation.
    folder = STAGING / QA_STAGE
    report = []
    for path in sorted(folder.glob("*.manifest.json")):
        batch_id = path.name[:-len(".manifest.json")]
        with sqlite3.connect(f"file:{DB}?mode=ro", uri=True) as conn:
            row = conn.execute("SELECT state FROM are_worldforge_qa_batches_v1 WHERE batch_id=?", (batch_id,)).fetchone()
        if row is None or row[0] != "pending":
            continue
        token = None
        try:
            verified = subprocess.run([BRIDGE_PY, "-m", "software_gpu.training.worldforge_qa_outbox",
                "validate-stage", "--db", str(DB), "--output-dir", str(STAGING), "--batch-id", batch_id],
                cwd=BRIDGE_CWD, capture_output=True, text=True, timeout=120)
            if verified.returncode or json.loads(verified.stdout).get("validated") is not True:
                raise RuntimeError("QA_STAGE_REFUSED")
            manifest = json.loads(path.read_bytes())
            remote_base(manifest)
            if manifest.get("protocol") != QA_PROTOCOL:
                raise RuntimeError("QA_PROTOCOL_REFUSED")
            files = {"manifest": path, "batch": folder / (batch_id + ".jsonl"),
                     "context": folder / (manifest["stream_id"] + ".context.json")}
            claim = qa_lease(batch_id, "claim")
            if not claim.get("acquired"):
                report.append({"batch_id": batch_id, "status": "busy"})
                continue
            token = claim["token"]
            with tempfile.TemporaryDirectory(prefix="are-worldforge-qa-deliver-") as tmp:
                # Bind the actual transfer files to DB bytes, not mutable staging paths.
                # This private temporary snapshot is verified again after its copy.
                transfer_root = Path(tmp) / "transfer"
                transfer_folder = transfer_root / QA_STAGE
                transfer_folder.mkdir(parents=True, mode=0o700)
                copied = {}
                limits = {"batch": 64 * 1024 * 1024, "manifest": 64 * 1024, "context": 256 * 1024}
                for role, source in files.items():
                    if source.is_symlink() or not source.is_file() or source.stat().st_size > limits[role]:
                        raise RuntimeError("QA_TRANSFER_FILE")
                    with source.open("rb") as handle:
                        data = handle.read(limits[role] + 1)
                    if len(data) > limits[role]:
                        raise RuntimeError("QA_TRANSFER_FILE_LIMIT")
                    copied[role] = transfer_folder / source.name
                    with copied[role].open("xb") as handle:
                        handle.write(data)
                repeat = subprocess.run([BRIDGE_PY, "-m", "software_gpu.training.worldforge_qa_outbox",
                    "validate-stage", "--db", str(DB), "--output-dir", str(transfer_root), "--batch-id", batch_id],
                    cwd=BRIDGE_CWD, capture_output=True, text=True, timeout=120)
                if repeat.returncode or json.loads(repeat.stdout).get("validated") is not True:
                    raise RuntimeError("QA_TRANSFER_REFUSED")
                manifest = json.loads(copied["manifest"].read_bytes())
                delivery = to_huggingface(manifest, copied, Path(tmp),
                                          lease_check=lambda: qa_lease(batch_id, "renew", token))
                qa_lease(batch_id, "renew", token)
                acknowledge(manifest, delivery)
                report.append({"batch_id": batch_id, "status": "delivered",
                               "revision": delivery["revision"], "uri": delivery["uri"]})
        except Exception as error:  # Never log possible credential/response values.
            report.append({"batch_id": batch_id, "status": "undelivered", "error": type(error).__name__})
        finally:
            if token is not None:
                try:
                    qa_lease(batch_id, "release", token)
                except Exception:
                    # An expired lease cannot be reassigned by this worker.
                    pass
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--backfill", action="store_true")
    parser.add_argument("--include-worldforge-qa", action="store_true")
    args = parser.parse_args(argv)
    RECEIPTS.mkdir(mode=0o700, exist_ok=True)
    states = batch_states()
    report = []
    for batch_id in staged():
        state = states.get(batch_id)
        receipt_path = RECEIPTS / f"{batch_id}.json"
        if receipt_path.exists():
            continue
        if state != "pending" and not args.backfill:
            continue
        try:
            manifest, files = load_staged(batch_id)
        except Exception as error:  # noqa: BLE001 - a damaged batch is refused; the others still go
            report.append({"batch_id": batch_id, "status": "refused", "errors": [f"{type(error).__name__}: {error}"]})
            continue
        errors = []
        with tempfile.TemporaryDirectory(prefix="are-deliver-") as tmp:
            delivery = None
            for target in targets():
                try:
                    delivery = target(manifest, files, Path(tmp))
                    break
                except Exception as error:  # noqa: BLE001 - every failure is recorded, then the next target is tried
                    errors.append(f"{target.__name__}: {type(error).__name__}: {error}")
            if delivery is None:
                report.append({"batch_id": batch_id, "status": "undelivered", "errors": errors})
                continue
            try:
                acked = acknowledge(manifest, delivery) if state == "pending" else None
            except Exception as error:  # noqa: BLE001 - not acknowledged: no receipt, the batch stays pending
                report.append({"batch_id": batch_id, "status": "unacknowledged", "revision": delivery["revision"],
                               "errors": errors + [f"acknowledge: {type(error).__name__}: {error}"]})
                continue
            receipt = {"batch_id": batch_id, "state_before": state, "target": delivery["target"],
                       "revision": delivery["revision"], "uri": delivery["uri"], "readback_verified": True,
                       "acknowledged_now": acked is not None, "earlier_errors": errors}
        receipt_path.write_text(json.dumps(receipt, indent=1, sort_keys=True))
        os.chmod(receipt_path, 0o600)
        report.append({"batch_id": batch_id, "status": "delivered", **receipt})
    result = {"protocol": "are.learning-export-deliver.v1", "batches": report}
    qa = deliver_qa_pending() if args.include_worldforge_qa else []
    if args.include_worldforge_qa:
        result["worldforge_qa_batches"] = qa
    print(json.dumps(result, sort_keys=True))
    return 1 if any(r["status"] not in ("delivered", "busy") for r in report + qa) else 0


if __name__ == "__main__":
    sys.exit(main())
