"""Deliver staged ARE learning batches (owner order 2026-12-13): Hugging Face first, Google Drive second.

The stage service (are-learning-export-stage) writes each exact 1,500-record batch, its manifest and the stream context
into export-staging without any network access. This step uploads them in one commit to the private dataset
Thorsu/are-softwaregpu-learning, reads every file back byte for byte at the pinned commit, and only then acknowledges a
pending batch through the bridge's own ack-readback (target huggingface, pinned blob URI). If Hugging Face fails, the
Google Drive delivery is attempted; it needs a configured Drive credential and reports DRIVE_NOT_CONFIGURED until then.
A batch is never acknowledged without a verified readback. Receipts go to export-receipts/.

Usage: deliver.py [--backfill]   (--backfill also uploads batches that are already acknowledged elsewhere)
"""
import argparse
import hashlib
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


def batch_states():
    conn = sqlite3.connect(f"file:{DB}?mode=ro", uri=True)
    try:
        return dict(conn.execute("SELECT batch_id, state FROM are_learning_export_batches_v1").fetchall())
    finally:
        conn.close()


def staged():
    for manifest_path in sorted(STAGING.glob("*.manifest.json")):
        manifest = json.loads(manifest_path.read_text())
        jsonl = manifest_path.with_name(manifest_path.name[:-len(".manifest.json")] + ".jsonl")
        context = STAGING / f"{manifest['stream_id']}.context.json"
        data = jsonl.read_bytes()
        if hashlib.sha256(data).hexdigest() != manifest["sha256"] or len(data) != manifest["bytes"]:
            raise RuntimeError("STAGED_BATCH_BYTES " + manifest["batch_id"])
        ctx = context.read_bytes()
        if hashlib.sha256(ctx).hexdigest() != manifest["context_sha256"]:
            raise RuntimeError("STAGED_CONTEXT_BYTES " + manifest["batch_id"])
        yield manifest, {"batch": jsonl, "manifest": manifest_path, "context": context}


def to_huggingface(manifest, files, workdir):
    token = TOKEN.read_text().strip()
    api = HfApi(token=token)
    base = f"data/{manifest['stream_id']}"
    remote = {role: f"{base}/{path.name}" for role, path in files.items()}
    commit = api.create_commit(
        repo_id=REPO, repo_type="dataset",
        operations=[CommitOperationAdd(path_in_repo=remote[role], path_or_fileobj=str(path)) for role, path in files.items()],
        commit_message=f"ARE learning batch {manifest['first_event_seq']}-{manifest['last_event_seq']} ({manifest['record_count']} records)")
    revision = commit.oid
    readback = {}
    for role, path in files.items():
        local = Path(hf_hub_download(REPO, remote[role], repo_type="dataset", revision=revision, token=token,
                                     local_dir=workdir / role))
        if local.read_bytes() != path.read_bytes():
            raise RuntimeError("HF_READBACK_BYTES " + remote[role])
        readback[role] = local
    uri = {role: f"https://huggingface.co/datasets/{REPO}/blob/{revision}/{remote[role]}" for role in remote}
    return {"target": "huggingface", "revision": revision, "uri": uri, "readback": readback}


def to_google_drive(manifest, files, workdir):
    raise RuntimeError("DRIVE_NOT_CONFIGURED: no Google Drive credential on this server yet")


def acknowledge(manifest, delivery):
    command = [BRIDGE_PY, "-m", "software_gpu.training.export_bridge", "ack-readback", "--db", str(DB),
               "--batch-id", manifest["batch_id"], "--readback", str(delivery["readback"]["batch"]),
               "--context-readback", str(delivery["readback"]["context"]), "--target", delivery["target"],
               "--uri", delivery["uri"]["batch"], "--revision", delivery["revision"],
               "--context-uri", delivery["uri"]["context"], "--context-revision", delivery["revision"],
               "--verified-private-connector-readback"]
    result = subprocess.run(command, cwd=BRIDGE_CWD, capture_output=True, text=True,
                            env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})
    if result.returncode != 0:
        raise RuntimeError("ACK_FAILED " + result.stderr.strip()[-400:])
    return json.loads(result.stdout)


def targets():
    """The delivery order (owner 2026-12-13): Hugging Face first, Google Drive second. Tests replace this list."""
    return (to_huggingface, to_google_drive)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--backfill", action="store_true")
    args = parser.parse_args(argv)
    RECEIPTS.mkdir(mode=0o700, exist_ok=True)
    states = batch_states()
    report = []
    for manifest, files in staged():
        batch_id = manifest["batch_id"]
        state = states.get(batch_id)
        receipt_path = RECEIPTS / f"{batch_id}.json"
        if receipt_path.exists():
            continue
        if state != "pending" and not args.backfill:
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
            acked = acknowledge(manifest, delivery) if state == "pending" else None
            receipt = {"batch_id": batch_id, "state_before": state, "target": delivery["target"],
                       "revision": delivery["revision"], "uri": delivery["uri"], "readback_verified": True,
                       "acknowledged_now": acked is not None, "earlier_errors": errors}
        receipt_path.write_text(json.dumps(receipt, indent=1, sort_keys=True))
        os.chmod(receipt_path, 0o600)
        report.append({"batch_id": batch_id, "status": "delivered", **receipt})
    print(json.dumps({"protocol": "are.learning-export-deliver.v1", "batches": report}, sort_keys=True))
    return 1 if any(r["status"] != "delivered" for r in report) else 0


if __name__ == "__main__":
    sys.exit(main())
