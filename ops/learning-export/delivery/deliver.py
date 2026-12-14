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
HISTORY = ("import json, sys\nfrom software_gpu.training.export_bridge import validate_destination_history\n"
           "data = json.load(sys.stdin)\nprint(json.dumps(validate_destination_history(data['manifest'], data['remote'])))\n")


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


def to_huggingface(manifest, files, workdir):
    token = TOKEN.read_text().strip()
    api = HfApi(token=token)

    def private_head():
        info = api.repo_info(REPO, repo_type="dataset")
        if info.private is not True:
            raise RuntimeError("HF_DATASET_NOT_PRIVATE")
        return info.sha
    head = private_head()
    base = f"data/{manifest['stream_id']}"
    remote = {role: f"{base}/{path.name}" for role, path in files.items()}
    present = set(api.list_repo_files(REPO, repo_type="dataset", revision=head))
    inventory = []
    for name in sorted(n for n in present if n.startswith(base + "/") and n.endswith(".manifest.json")):
        local = hf_hub_download(REPO, name, repo_type="dataset", revision=head, token=token,
                                local_dir=workdir / "inventory")
        inventory.append(json.loads(Path(local).read_bytes()))
    history = destination_history(manifest, inventory)
    if history.get("same_batch_present") and set(remote.values()) <= present:
        revision = head  # the same batch is already there: reuse it, the readback below still checks every byte
    else:
        commit = api.create_commit(
            repo_id=REPO, repo_type="dataset", parent_commit=head,
            operations=[CommitOperationAdd(path_in_repo=remote[role], path_or_fileobj=str(path))
                        for role, path in files.items()],
            commit_message=f"ARE learning batch {manifest['first_event_seq']}-{manifest['last_event_seq']} "
                           f"({manifest['record_count']} records)")
        revision = commit.oid
    readback = {}
    for role, path in files.items():
        local = Path(hf_hub_download(REPO, remote[role], repo_type="dataset", revision=revision, token=token,
                                     local_dir=workdir / role))
        if local.read_bytes() != path.read_bytes():
            raise RuntimeError("HF_READBACK_BYTES " + remote[role])
        readback[role] = local
    uri = {role: f"https://huggingface.co/datasets/{REPO}/blob/{revision}/{remote[role]}" for role in remote}

    def still_private():
        return api.repo_info(REPO, repo_type="dataset").private is True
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
    print(json.dumps({"protocol": "are.learning-export-deliver.v1", "batches": report}, sort_keys=True))
    return 1 if any(r["status"] != "delivered" for r in report) else 0


if __name__ == "__main__":
    sys.exit(main())
