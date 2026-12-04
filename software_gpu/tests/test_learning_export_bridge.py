"""Offline transport contracts, not evidence of a Hugging Face upload.

Rows here are deliberately synthetic protocol fixtures in a temporary SQLite
database. Real learner/render capture is exercised in test_learning_export;
external delivery is accepted operationally only after connector byte readback.
"""
import base64
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import json
from pathlib import Path
import shutil
import sqlite3
from tempfile import TemporaryDirectory
from threading import Event
import time
import unittest

from software_gpu.learning import LocalLearner
from software_gpu.training.learning_export import (
    enable_capture, prepare_batch, export_status, context_payload,
)
from software_gpu.training.export_bridge import (
    stage, packet, acknowledge_readback, validate_destination_history,
)
from software_gpu.training.export_lease import lease


class LearningExportBridgeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.fixture = TemporaryDirectory()
        cls.seed = Path(cls.fixture.name) / "fixture.sqlite3"
        LocalLearner(cls.seed)
        enable_capture(cls.seed)
        scope = json.dumps({"stage": "offline-protocol-fixture", "production_evidence": False})
        with closing(sqlite3.connect(cls.seed)) as db, db:
            db.executemany("INSERT INTO samples(scope,outcome,served,reference_ns) VALUES(?,?,?,?)",
                           [(scope, "observe", "reference", 1)] * 4115)

    @classmethod
    def tearDownClass(cls):
        cls.fixture.cleanup()

    def setUp(self):
        self.tmp = TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.db = self.root / "copy.sqlite3"
        shutil.copyfile(self.seed, self.db)
        self.batch = prepare_batch(self.db)
        self.revision = "a" * 40
        self.uri = ("https://huggingface.co/datasets/example/offline-fixture/blob/"
                    + self.revision + "/data/shard.jsonl")
        self.context_file = self.root / "explicit-offline-context-fixture.json"
        self.context_file.write_bytes(context_payload(self.db))

    def readback(self, payload=None):
        path = self.root / "explicit-offline-readback-fixture.jsonl"
        path.write_bytes(self.batch.payload if payload is None else payload)
        return path

    def ack(self, path, **changes):
        args = dict(target="huggingface", uri=self.uri, revision=self.revision,
                    private=True, connector_readback=True, context_readback_path=self.context_file,
                    context_uri=self.uri.replace("data/shard.jsonl", "contexts/source.json"),
                    context_revision=self.revision)
        args.update(changes)
        return acknowledge_readback(self.db, self.batch.batch_id, path, **args)

    def test_packet_and_stage_preserve_original_bytes_across_retry(self):
        first = packet(self.db, self.batch.batch_id)
        self.assertEqual(base64.b64decode(first["payload"], validate=True), self.batch.payload)
        self.assertEqual(first["manifest"], self.batch.manifest)
        self.assertEqual(base64.b64decode(first["context_payload"], validate=True), context_payload(self.db))
        self.assertEqual(packet(self.db, self.batch.batch_id), first)
        result = stage(self.db, self.root / "staging")
        self.assertEqual(result["status"], "pending")
        self.assertEqual(Path(result["files"]["jsonl_path"]).read_bytes(), self.batch.payload)
        self.assertEqual(export_status(self.db)["acknowledged_events"], 0)

    def test_remote_history_rejects_divergent_copy_of_same_event_range(self):
        manifest = self.batch.manifest
        self.assertFalse(validate_destination_history(manifest, [])["same_batch_present"])
        self.assertTrue(validate_destination_history(manifest, [manifest])["same_batch_present"])
        fork = dict(manifest, sha256="f" * 64, batch_id="forked-source-copy")
        with self.assertRaisesRegex(ValueError, "EVENT_ID_CONFLICT"):
            validate_destination_history(manifest, [fork])
        partial_overlap = dict(manifest, first_event_seq=manifest["last_event_seq"])
        with self.assertRaisesRegex(ValueError, "EVENT_ID_CONFLICT"):
            validate_destination_history(manifest, [partial_overlap])
        with self.assertRaisesRegex(ValueError, "MANIFEST_INVALID"):
            validate_destination_history(manifest, [{"claim": "missing actual receipt"}])

    def test_only_one_concurrent_delivery_actor_can_claim_stream(self):
        lease_db = self.root / "lease.sqlite3"
        def claim(_):
            return lease(self.db, lease_db, self.batch.batch_id, action="claim")
        with ThreadPoolExecutor(max_workers=2) as workers:
            results = list(workers.map(claim, range(2)))
        self.assertEqual(sum(result["acquired"] for result in results), 1)
        owner = next(result for result in results if result["acquired"])
        with self.assertRaisesRegex(ValueError, "NOT_OWNED"):
            lease(self.db, lease_db, self.batch.batch_id, action="check", token="wrong")
        self.assertTrue(lease(self.db, lease_db, self.batch.batch_id,
                              action="check", token=owner["token"])["owned"])
        lease(self.db, lease_db, self.batch.batch_id, action="release", token=owner["token"])
        newer = claim(None)
        self.assertTrue(newer["acquired"])
        self.assertGreater(newer["fence"], owner["fence"])
        with self.assertRaisesRegex(ValueError, "NOT_OWNED"):
            lease(self.db, lease_db, self.batch.batch_id, action="renew", token=owner["token"])

    def test_delivery_lease_rejects_source_alias_and_foreign_db(self):
        with self.assertRaisesRegex(ValueError, "SOURCE_ALIAS"):
            lease(self.db, self.db, self.batch.batch_id, action="claim")
        foreign = self.root / "foreign.sqlite3"
        with closing(sqlite3.connect(foreign)) as conn:
            conn.execute("CREATE TABLE original(value TEXT)")
        original = foreign.read_bytes()
        with self.assertRaisesRegex(ValueError, "DATABASE_INVALID"):
            lease(self.db, foreign, self.batch.batch_id, action="claim")
        self.assertEqual(foreign.read_bytes(), original)

    def test_delivery_lease_expiry_is_checked_after_sqlite_lock_wait(self):
        lease_db = self.root / "lease.sqlite3"
        owner = lease(self.db, lease_db, self.batch.batch_id, action="claim")
        started = Event()
        with closing(sqlite3.connect(lease_db, isolation_level=None)) as blocker:
            expiry = time.time_ns() + 400_000_000
            blocker.execute("UPDATE leases SET expires_ns=?", (expiry,))
            blocker.execute("BEGIN IMMEDIATE")

            def blocked_check():
                started.set()
                return lease(self.db, lease_db, self.batch.batch_id,
                             action="check", token=owner["token"])

            with ThreadPoolExecutor(max_workers=1) as worker:
                future = worker.submit(blocked_check)
                self.assertTrue(started.wait(2))
                # The real SQLite writer lock remains held until after expiry.
                Event().wait(max(0, (expiry - time.time_ns()) / 1e9) + 0.1)
                self.assertFalse(future.done())
                blocker.commit()
                with self.assertRaisesRegex(ValueError, "EXPIRED"):
                    future.result(timeout=2)

    def test_explicit_offline_readback_contract_and_idempotent_ack(self):
        path = self.readback()
        self.ack(path)
        self.ack(path)
        state = export_status(self.db)
        self.assertEqual(state["acknowledged_events"], 1500)
        self.assertEqual(state["unexported_events"], 2615)
        self.assertEqual(stage(self.db, self.root / "staging")["status"], "waiting")
        # Acknowledgement does not erase the immutable source payload.
        self.assertEqual(base64.b64decode(packet(self.db, self.batch.batch_id)["payload"]),
                         self.batch.payload)

    def test_partial_or_different_remote_bytes_never_ack(self):
        for bad in (self.batch.payload[:-1], b" " + self.batch.payload[1:]):
            with self.subTest(length=len(bad)):
                with self.assertRaisesRegex(ValueError, "EXPORT_READBACK"):
                    self.ack(self.readback(bad))
                self.assertEqual(export_status(self.db)["acknowledged_events"], 0)

    def test_missing_or_different_context_never_ack(self):
        path = self.readback()
        with self.assertRaisesRegex(ValueError, "CONTEXT_READBACK_REQUIRED"):
            self.ack(path, context_readback_path=None)
        original = self.context_file.read_bytes()
        self.context_file.write_bytes(b" " + original[1:])
        with self.assertRaisesRegex(ValueError, "CONTEXT_READBACK_BYTES"):
            self.ack(path)
        self.assertEqual(export_status(self.db)["acknowledged_events"], 0)

    def test_unverified_or_public_destination_never_ack(self):
        path = self.readback()
        for flags in ({"private": False}, {"connector_readback": False},
                      {"revision": "main"}, {"revision": "b" * 40},
                      {"uri": "https://example.invalid/data.jsonl"}):
            with self.subTest(flags=flags), self.assertRaisesRegex(ValueError, "EXPORT_"):
                self.ack(path, **flags)
        self.assertEqual(export_status(self.db)["acknowledged_events"], 0)

    def test_source_database_cannot_be_submitted_as_readback(self):
        with self.assertRaisesRegex(ValueError, "SOURCE_ALIAS"):
            self.ack(self.db)
        self.assertEqual(export_status(self.db)["acknowledged_events"], 0)

    def test_drive_and_logbook_are_distinct_receipt_targets(self):
        path = self.readback()
        self.ack(path, target="google_drive", uri="https://drive.google.com/file/d/offline_fixture/view",
                 revision="fixture-version-1", context_revision="fixture-context-version-1",
                 context_uri="https://drive.google.com/file/d/offline_context_fixture/view")
        self.assertEqual(export_status(self.db)["acknowledged_events"], 1500)


if __name__ == "__main__":
    unittest.main()
