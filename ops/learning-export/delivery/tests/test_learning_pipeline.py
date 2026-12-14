"""Runtime and regression tests for ARE SoftwareGPU learning and its export (owner order 2026-12-13).

Runtime tests drive the real code on a temporary copy of the real learning database: the installed SoftwareGPU learner
records measurements, the export bridge stages a batch, and deliver.py acknowledges only verified readbacks. Nothing here
touches the real database, the staging folder or the network. Run with the delivery venv:

    cd ops/learning-export/delivery/tests && <delivery venv>/bin/python -m unittest test_feed_game_models test_learning_pipeline -v
"""
import hashlib
import os
import importlib.util
import json
import shutil
import sqlite3
import subprocess
import tempfile
import unittest
from pathlib import Path

REAL_DB = Path(os.environ.get("ARE_LEARNING_DB", "/var/lib/unityarpg/.local/state/are-softwaregpu/learning-v1.sqlite3"))
ENGINE_PY = os.environ.get("ARE_ENGINE_PY", "/opt/are-media/learning-current/venv/bin/python")
BRIDGE_CWD = os.environ.get("ARE_BRIDGE_CWD", "/opt/are-learning-export/current")
DELIVER = Path(__file__).resolve().parents[1] / "deliver.py"
# These runtime tests drive the deployed engine on a copy of the deployed learning database; elsewhere they skip.
DEPLOYED = REAL_DB.is_file() and Path(ENGINE_PY).is_file() and Path(BRIDGE_CWD).is_dir()
# The health check sets ARE_REQUIRE_DEPLOYMENT=1: then a missing deployment fails instead of skipping.
REQUIRED = os.environ.get("ARE_REQUIRE_DEPLOYMENT") == "1"

LEARN = r'''
import hashlib, json, sys
from software_gpu.learning import LocalLearner, scope_key
db, count = sys.argv[1], int(sys.argv[2])
learner = LocalLearner(db)
key = scope_key(stage="runtime-test", variant="export-probe")
for _ in range(count):
    _, receipt = learner.execute(key, lambda alternative: b"frame" * 16, fingerprint=lambda r: hashlib.sha256(r).hexdigest())
    if "sample_id" not in receipt:
        raise SystemExit("NO_SAMPLE " + json.dumps(receipt))
print(json.dumps(receipt))
'''


def load_deliver():
    spec = importlib.util.spec_from_file_location("are_deliver", DELIVER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


@unittest.skipUnless(DEPLOYED or REQUIRED, "needs the deployed learning database, engine and export bridge")
class LearningPipeline(unittest.TestCase):
    def setUp(self):
        self.assertTrue(DEPLOYED, "ARE_REQUIRE_DEPLOYMENT=1 but the deployed database, engine or bridge is missing")
        self.tmp = Path(tempfile.mkdtemp(prefix="are-learning-test-"))
        self.db = self.tmp / "learning-v1.sqlite3"
        # The backup API copies a consistent snapshot even while the services read the real file.
        with sqlite3.connect(f"file:{REAL_DB}?mode=ro", uri=True) as source, sqlite3.connect(self.db) as target:
            source.backup(target)
        self.staging = self.tmp / "staging"

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    # -- helpers -------------------------------------------------------------------------------------------------------
    def learn(self, count):
        out = subprocess.run([ENGINE_PY, "-I", "-c", LEARN, str(self.db), str(count)], capture_output=True, text=True,
                             env={"ARE_LEARNING_DB": "off", "PYTHONDONTWRITEBYTECODE": "1"})
        self.assertEqual(0, out.returncode, out.stderr[-800:])
        return json.loads(out.stdout)

    def bridge(self, *args):
        out = subprocess.run([ENGINE_PY, "-m", "software_gpu.training.export_bridge", *args, "--db", str(self.db)],
                             cwd=BRIDGE_CWD, capture_output=True, text=True,
                             env={"PYTHONDONTWRITEBYTECODE": "1", "ARE_LEARNING_DB": "off"})
        self.assertEqual(0, out.returncode, out.stderr[-800:])
        return json.loads(out.stdout)

    def count(self, sql):
        with sqlite3.connect(self.db) as conn:
            return conn.execute(sql).fetchone()[0]

    def stage_pending_batch(self):
        status = self.bridge("status")
        missing = status["trigger_count"] - status["available_events"]
        if missing > 0:
            self.learn(missing)
        staged = self.bridge("stage", "--output-dir", str(self.staging))
        self.assertEqual("pending", staged["status"], staged)
        return staged

    # -- runtime: learning is captured -------------------------------------------------------------------------------
    def test_a_measurement_by_the_installed_engine_is_captured_for_export(self):
        before_events = self.count("SELECT COUNT(*) FROM are_learning_export_events_v1")
        before_available = self.bridge("status")["available_events"]
        receipt = self.learn(1)
        self.assertEqual(before_events + 1, self.count("SELECT COUNT(*) FROM are_learning_export_events_v1"))
        last = json.loads(self.count("SELECT raw_json FROM are_learning_export_events_v1 ORDER BY event_seq DESC LIMIT 1"))
        self.assertEqual(receipt["sample_id"], last["source_fields"]["id"], "The export event is this sample")
        self.assertEqual(before_available + 1, self.bridge("status")["available_events"])

    def test_the_ring_buffer_drops_old_samples_but_never_their_export_events(self):
        events = self.count("SELECT COUNT(*) FROM are_learning_export_events_v1")
        self.learn(25)
        self.assertEqual(4096, self.count("SELECT COUNT(*) FROM samples"), "The learner keeps its 4096-sample window")
        self.assertEqual(events + 25, self.count("SELECT COUNT(*) FROM are_learning_export_events_v1"),
                         "Every new sample reached the append-only export table before older ones were dropped")
        with sqlite3.connect(self.db) as conn, self.assertRaises(sqlite3.DatabaseError):
            conn.execute("DELETE FROM are_learning_export_events_v1 WHERE event_seq = 1")

    def test_stage_waits_below_the_threshold_and_writes_one_exact_batch_at_it(self):
        status = self.bridge("status")
        if status["available_events"] < status["trigger_count"]:
            self.assertEqual("waiting", self.bridge("stage", "--output-dir", str(self.staging))["status"])
        staged = self.stage_pending_batch()
        manifest = json.loads(next(self.staging.glob("*.manifest.json")).read_text())
        self.assertEqual(1500, manifest["record_count"])
        batch = next(self.staging.glob("*-*.jsonl"))
        self.assertEqual(manifest["sha256"], hashlib.sha256(batch.read_bytes()).hexdigest())
        self.assertEqual(1500, len(batch.read_bytes().splitlines()))
        self.assertIsNotNone(staged["files"])

    # -- regression: delivery ----------------------------------------------------------------------------------------
    def deliver_module(self):
        deliver = load_deliver()
        deliver.DB, deliver.STAGING, deliver.RECEIPTS = self.db, self.staging, self.tmp / "receipts"
        deliver.BRIDGE_PY, deliver.BRIDGE_CWD = ENGINE_PY, BRIDGE_CWD
        return deliver

    def fake_upload(self, calls, revision="a" * 40):
        def to_hf(manifest, files, workdir):
            calls.append(manifest["batch_id"])
            readback = {}
            for role, path in files.items():
                (workdir / role).mkdir(parents=True, exist_ok=True)
                readback[role] = Path(shutil.copy(path, workdir / role / path.name))
            uri = {role: f"https://huggingface.co/datasets/Thorsu/are-softwaregpu-learning/blob/{revision}/data/s/{p.name}"
                   for role, p in files.items()}
            return {"target": "huggingface", "revision": revision, "uri": uri, "readback": readback,
                    "still_private": lambda: True}
        return to_hf

    def state(self, batch_id):
        with sqlite3.connect(self.db) as conn:
            return conn.execute("SELECT state FROM are_learning_export_batches_v1 WHERE batch_id=?", (batch_id,)).fetchone()[0]

    def test_a_verified_delivery_acknowledges_the_batch_once_and_is_not_repeated(self):
        self.stage_pending_batch()
        deliver, calls = self.deliver_module(), []
        deliver.targets = lambda: (self.fake_upload(calls), deliver.to_google_drive)
        self.assertEqual(0, deliver.main([]))
        batch_id = calls[0]
        self.assertEqual("acked", self.state(batch_id))
        receipt = json.loads((self.tmp / "receipts" / f"{batch_id}.json").read_text())
        self.assertEqual("huggingface", receipt["target"])
        self.assertTrue(receipt["acknowledged_now"])
        self.assertEqual(0, deliver.main([]))
        self.assertEqual(1, len(calls), "A delivered batch is not uploaded again")

    def test_without_any_working_target_nothing_is_acknowledged(self):
        self.stage_pending_batch()
        deliver = self.deliver_module()

        def broken(manifest, files, workdir):
            raise RuntimeError("HF_DOWN")
        deliver.targets = lambda: (broken, deliver.to_google_drive)
        self.assertEqual(1, deliver.main([]))
        batch_id = json.loads(next(self.staging.glob("*.manifest.json")).read_text())["batch_id"]
        self.assertEqual("pending", self.state(batch_id), "Fail closed: the batch stays pending for the next hour")
        self.assertFalse((self.tmp / "receipts" / f"{batch_id}.json").exists())

    def test_hugging_face_falls_back_to_drive_in_order(self):
        self.stage_pending_batch()
        deliver, order, calls = self.deliver_module(), [], []

        def broken(manifest, files, workdir):
            order.append("huggingface")
            raise RuntimeError("HF_DOWN")
        upload = self.fake_upload(calls)

        def drive(manifest, files, workdir):
            order.append("google_drive")
            return upload(manifest, files, workdir)
        deliver.targets = lambda: (broken, drive)
        self.assertEqual(0, deliver.main([]))
        self.assertEqual(["huggingface", "google_drive"], order)

    def test_a_readback_that_differs_from_the_upload_is_refused(self):
        self.stage_pending_batch()
        deliver = self.deliver_module()
        tmp = self.tmp

        class FakeApi:
            def __init__(self, token):
                pass

            def repo_info(self, repo_id, repo_type):
                return type("Info", (), {"private": True, "sha": "0" * 40})()

            def list_repo_files(self, repo_id, repo_type, revision):
                return []

            def create_commit(self, **kwargs):
                return type("Commit", (), {"oid": "b" * 40})()

        def corrupt_download(repo, name, repo_type, revision, token, local_dir):
            path = Path(local_dir) / Path(name).name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"not the uploaded bytes\n")
            return str(path)
        deliver.HfApi, deliver.hf_hub_download = FakeApi, corrupt_download
        token = tmp / "token"
        token.write_text("hf_test")
        deliver.TOKEN = token
        manifest = json.loads(next(self.staging.glob("*.manifest.json")).read_text())
        files = deliver.staged_files(manifest["batch_id"])
        deliver.destination_history = lambda manifest, inventory: {"same_batch_present": False}
        with self.assertRaisesRegex(RuntimeError, "HF_READBACK_BYTES"):
            deliver.to_huggingface(manifest, files, tmp / "work")

    def test_a_tampered_staged_batch_is_never_delivered(self):
        self.stage_pending_batch()
        deliver = self.deliver_module()
        batch = next(self.staging.glob("*-*.jsonl"))
        batch.write_bytes(batch.read_bytes()[:-2] + b"\n")
        calls = []
        deliver.targets = lambda: (self.fake_upload(calls),)
        self.assertEqual(1, deliver.main([]))
        self.assertEqual([], calls, "A batch whose bytes differ from its manifest is never uploaded")
        batch_id = json.loads(next(self.staging.glob("*.manifest.json")).read_text())["batch_id"]
        self.assertEqual("pending", self.state(batch_id))


if __name__ == "__main__":
    unittest.main()
