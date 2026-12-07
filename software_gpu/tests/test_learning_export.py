"""Real SQLite/export integration and explicitly synthetic protocol fixtures.

Bulk SQL rows and remote receipts below are TEST-ONLY protocol fixtures, never
production measurements or evidence of remote delivery. Separate tests exercise
actual LocalLearner.execute retention and complete CPU raster/refiner calls.
No renderer, database, clock, hash, or network result is mocked.
"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import struct
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import patch

from software_gpu.training import learning_export as export
from software_gpu.benchmarks.compare_tile_backends import FlatShader, make_fixture
from software_gpu.graphics.display_bloom import apply_display_bloom, _quality_weight
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.learning import LocalLearner, MAX_SAMPLES, scope_key
from software_gpu.refinement import CoordinateRefiner


PROJECT = Path(__file__).resolve().parents[2]
FIXTURE_SCOPE = json.dumps({"stage": "protocol_fixture_only", "not_runtime_evidence": True},
                          sort_keys=True, separators=(",", ":"))
SAMPLE_INSERT = ("INSERT INTO samples(scope,outcome,served,reference_ns,candidate_ns,"
                 "reference_hash,candidate_hash) VALUES(?,?,?,?,?,?,?)")
FIXTURE_ROW = (FIXTURE_SCOPE, "observe", "reference", 100, None, None, None)


class LearningExportTests(unittest.TestCase):
    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="are-export-contract-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        settings = patch.dict(os.environ, {"ARE_LEARNING_DB": "off", "ARE_REFINEMENT_MODE": "learn",
                                          "XDG_STATE_HOME": str(self.root / "state")})
        settings.start()
        self.addCleanup(settings.stop)
        self.path = self.root / "learning.sqlite3"
        self.learner = LocalLearner(self.path)

    def add_protocol_fixtures(self, count, *, row=FIXTURE_ROW):
        """Fast, explicitly synthetic schema rows for threshold/parser tests."""
        with closing(sqlite3.connect(self.path, timeout=10)) as conn, conn:
            conn.execute("INSERT OR IGNORE INTO models(scope,runs,pairs,reference_ns,candidate_ns,"
                         "log_gain,recent_wins,blocked) VALUES(?,1,0,100,NULL,NULL,0,0)", (row[0],))
            conn.executemany(SAMPLE_INSERT, (row for _ in range(count)))

    def pending(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(4115)
        batch = export.prepare_batch(self.path)
        self.assertIsNotNone(batch)
        return batch

    @staticmethod
    def fixture_receipt(batch):
        # This is an ack-validation fixture; no upload/readback is performed.
        return {"readback_verified": True, "sha256": batch.sha256,
                "target": "test_protocol_fixture", "uri": "test-only://batch/" + batch.batch_id}

    @staticmethod
    def events(batch):
        return [json.loads(line) for line in batch.payload.splitlines()]

    def cli(self, *args, expected=0):
        process = subprocess.run([sys.executable, "-m", "software_gpu.training.learning_export", *args],
                                 cwd=PROJECT, capture_output=True, text=True, timeout=30)
        self.assertEqual(process.returncode, expected, process.stdout + process.stderr)
        return json.loads(process.stdout) if expected == 0 else process

    def test_status_is_read_only_enable_is_idempotent_and_preserves_source_schema(self):
        with closing(sqlite3.connect(self.path)) as conn:
            original = conn.execute("SELECT name,sql FROM sqlite_master WHERE name IN ('samples','models') "
                                    "ORDER BY name").fetchall()
        self.assertFalse(export.export_status(self.path)["enabled"])
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM sqlite_master WHERE name LIKE "
                                          "'are_learning_export_%'").fetchone()[0], 0)
        first = export.enable_capture(self.path)
        second = export.enable_capture(self.path)
        self.assertTrue(first["enabled"])
        self.assertEqual(first["stream_id"], second["stream_id"])
        self.assertEqual((second["trigger_count"], second["batch_size"]), (4090, 1500))
        self.assertEqual(second["capture_trigger_count"], 4090)
        self.assertEqual(second["total_events"], 0)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT name,sql FROM sqlite_master WHERE name IN ('samples','models') "
                                          "ORDER BY name").fetchall(), original)
            self.assertEqual(conn.execute("PRAGMA application_id").fetchone()[0], 0x4152454C)
            self.assertEqual(conn.execute("PRAGMA user_version").fetchone()[0], 1)
            for name in ("coordinate_search_v1", "coordinate_approved_v1", "bloom_weights"):
                self.assertIsNotNone(conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
                                                 (name,)).fetchone())

    def test_foreign_or_missing_database_is_rejected_without_creation(self):
        missing = self.root / "missing.sqlite3"
        with self.assertRaises((export.ExportError, sqlite3.Error, OSError)):
            export.enable_capture(missing)
        self.assertFalse(missing.exists())
        foreign = self.root / "foreign.sqlite3"
        with closing(sqlite3.connect(foreign)) as conn:
            conn.execute("CREATE TABLE foreign_data(value TEXT)")
        before = foreign.read_bytes()
        with self.assertRaises(export.ExportError):
            export.enable_capture(foreign)
        self.assertEqual(foreign.read_bytes(), before)

    def test_incompatible_coordinate_schema_rolls_back_whole_enable(self):
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("CREATE TABLE coordinate_search_v1(id INTEGER PRIMARY KEY,scope TEXT UNIQUE,"
                         "revision INTEGER NOT NULL,state TEXT NOT NULL,rest INTEGER NOT NULL DEFAULT 0)")
        with self.assertRaises(export.ExportError):
            export.enable_capture(self.path)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM sqlite_master WHERE name LIKE "
                                          "'are_learning_export_%'").fetchone()[0], 0)
            self.assertIsNone(conn.execute("SELECT 1 FROM sqlite_master WHERE name='coordinate_approved_v1'").fetchone())
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM samples").fetchone()[0], 0)

    def test_removed_capture_trigger_is_detected_and_never_silently_repaired(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(1)
        with closing(sqlite3.connect(self.path)) as conn, conn:
            trigger = conn.execute("SELECT name FROM sqlite_master WHERE type='trigger' AND tbl_name='samples' "
                                   "AND name LIKE 'are_learning_export_%'").fetchone()[0]
            conn.execute('DROP TRIGGER "' + trigger.replace('"', '""') + '"')
        for operation in (export.export_status, export.enable_capture, export.prepare_batch):
            with self.subTest(operation=operation.__name__):
                with self.assertRaisesRegex(export.ExportError, "CAPTURE_SCHEMA_CHANGED"):
                    operation(self.path)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertIsNone(conn.execute("SELECT 1 FROM sqlite_master WHERE name=?", (trigger,)).fetchone())
            self.assertEqual(conn.execute(f"SELECT COUNT(*) FROM {export.EVENTS}").fetchone()[0], 1)

    def test_legacy_bootstrap_is_once_only_and_coordinate_profiles_are_context(self):
        self.add_protocol_fixtures(2)
        refiner = CoordinateRefiner(self.learner)
        self.addCleanup(refiner.close)
        with closing(self.learner._connect()) as conn:
            refiner._ensure_schema(conn)
        state = json.dumps({"settings": {"tile": 8}, "cursor": 0, "pairs": [],
                            "history": [], "blocked": []})
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("INSERT INTO coordinate_search_v1(scope,revision,state,rest) VALUES(?,1,?,0)",
                         (FIXTURE_SCOPE, state))
        first = export.enable_capture(self.path)
        self.assertEqual((first["total_events"], first["legacy_events"], first["coordinate_events"],
                          first["context_snapshots"]), (2, 2, 0, 2))
        self.assertEqual(export.enable_capture(self.path), first)
        self.add_protocol_fixtures(4113)
        records = self.events(export.prepare_batch(self.path))
        for index, event in enumerate(records[:2], 1):
            self.assertEqual(event["capture_kind"], "legacy_bootstrap")
            self.assertTrue(event["provenance"]["legacy"])
            self.assertIsNone(event["provenance"]["source_revision"])
            self.assertIn("not_historical", event["provenance"]["snapshot_semantics"])
            self.assertEqual(event["raw"]["source_fields"]["id"], index)

    def test_activation_context_preserves_models_coordinates_and_bloom_without_new_events(self):
        """Existing SQLite rows are context fixtures, never newly observed work."""
        self.add_protocol_fixtures(2)
        refiner = CoordinateRefiner(self.learner)
        self.addCleanup(refiner.close)
        with closing(self.learner._connect()) as conn:
            refiner._ensure_schema(conn)
        state = json.dumps({"settings": {"tile": 8}, "cursor": 0, "pairs": [],
                            "history": [], "blocked": []})
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("INSERT INTO coordinate_search_v1(scope,revision,state,rest) VALUES(?,1,?,0)",
                         (FIXTURE_SCOPE, state))
            conn.execute("CREATE TABLE bloom_weights(frame_key TEXT UNIQUE,gain_step INTEGER NOT NULL)")
            conn.execute("INSERT INTO bloom_weights VALUES('protocol-fixture-frame',7)")
            conn.row_factory = sqlite3.Row
            original = {name: dict(conn.execute('SELECT * FROM "' + name + '"').fetchone())
                        for name in ("models", "coordinate_search_v1", "bloom_weights")}
        enabled = export.enable_capture(self.path)
        self.assertEqual((enabled["total_events"], enabled["context_snapshots"]), (2, 3))
        context = export.read_context(self.path)
        self.assertIsNone(context["source_revision"])
        self.assertIn("activation", context["snapshot_semantics"])
        self.assertEqual(len(context["records"]), 3)
        self.assertEqual({row["source_table"]: row["raw"] for row in context["records"]}, original)
        self.assertTrue(all(row["source_row_id"] is not None for row in context["records"]))
        changed_state = json.dumps({"settings": {"tile": 8}, "cursor": 0, "pairs": [],
                                    "history": [], "blocked": [], "protocol_fixture_change": True})
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("UPDATE models SET runs=runs+99")
            conn.execute("UPDATE coordinate_search_v1 SET state=?,revision=revision+1", (changed_state,))
            conn.execute("UPDATE bloom_weights SET gain_step=8")
        self.assertEqual(export.read_context(self.path), context)

        self.assertEqual((export.export_status(self.path)["context_snapshots"],
                          export.export_status(self.path)["total_events"]), (3, 4))
        self.add_protocol_fixtures(4111)
        batch = export.prepare_batch(self.path)
        result = export.write_batch(batch, self.root / "context-archive", source_path=self.path)
        path = Path(result["context_path"])
        raw = path.read_bytes()
        self.assertEqual(json.loads(raw), context)
        self.assertEqual(batch.manifest["context_sha256"], hashlib.sha256(raw).hexdigest())
        self.assertEqual(batch.manifest["context_bytes"], len(raw))
        self.assertEqual(batch.manifest["context_record_count"], 3)
        self.assertEqual(export.write_batch(batch, path.parent, source_path=self.path), result)
        path.write_bytes(b"conflicting-context-protocol-fixture\n")
        with self.assertRaises(export.ExportError):
            export.write_batch(batch, path.parent, source_path=self.path)
        self.assertEqual(export.read_context(self.path), context)

    def test_context_can_be_published_below_threshold_without_reserving_events(self):
        self.add_protocol_fixtures(1)
        export.enable_capture(self.path)
        before = export.export_status(self.path)
        raw = export.context_payload(self.path)
        self.assertTrue(raw.endswith(b"\n"))
        self.assertEqual(json.loads(raw), export.read_context(self.path))
        result = export.write_context(self.path, self.root / "context-only")
        self.assertEqual(Path(result["context_path"]).read_bytes(), raw)
        self.assertEqual(result["context_sha256"], hashlib.sha256(raw).hexdigest())
        self.assertEqual(result["context_bytes"], len(raw))
        self.assertEqual(export.export_status(self.path), before)
        self.assertIsNone(export.prepare_batch(self.path))
        self.assertEqual(export.write_context(self.path, self.root / "context-only"), result)

    def test_real_execute_and_raster_rows_capture_original_values_and_model_at_commit(self):
        export.enable_capture(self.path)
        key = scope_key(stage="test_real_sum_operation")
        def operation(_):
            return sum(value * value for value in range(32)).to_bytes(4, "little")
        digest = lambda value: hashlib.sha256(value).hexdigest()
        originals = []
        for _ in range(2):
            output, receipt = self.learner.execute(key, operation, digest)
            self.assertEqual(output, operation(False))
            self.assertEqual(receipt["outcome"], "matched")
            originals.append(self.learner.samples(1)[0])
        with patch.dict(os.environ, {"ARE_LEARNING_DB": str(self.path), "ARE_REFINEMENT_MODE": "learn"}):
            frame = Framebuffer(24, 24)
            renderer = SoftwareRasterizer(frame, num_threads=1)
            try:
                vertices, faces = make_fixture(2, .4)
                renderer.draw_mesh(vertices, faces, FlatShader())
                self.assertIsNotNone(renderer.last_learning_receipt)
                self.assertTrue((frame.depth_buffer < 1).any())
            finally:
                renderer.executor.shutdown(wait=True)
        originals.append(self.learner.samples(1)[0])
        self.add_protocol_fixtures(4112)
        records = self.events(export.prepare_batch(self.path))
        for index, original in enumerate(originals):
            event = records[index]
            self.assertEqual(event["protocol"], "are.learning-event.v1")
            self.assertEqual(event["event_kind"], "learning_sample")
            self.assertEqual(event["capture_kind"], "sample_insert")
            self.assertEqual(event["raw"]["source_fields"], original)
            self.assertEqual(event["scope"], json.loads(original["scope"]))
            self.assertFalse(event["provenance"]["legacy"])
            self.assertIsNone(event["provenance"]["source_revision"])
        self.assertEqual(records[0]["raw"]["model_at_capture"]["runs"], 1)
        self.assertEqual(records[1]["raw"]["model_at_capture"]["runs"], 2)

    def test_4089_does_not_reserve_and_4090_reserves_exact_oldest_1500(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(4089)
        self.assertIsNone(export.prepare_batch(self.path))
        self.assertIsNone(export.export_status(self.path)["pending_batch"])
        self.add_protocol_fixtures(1)
        batch = export.prepare_batch(self.path)
        self.assertIsNotNone(batch)
        self.assertEqual((batch.record_count, batch.first_seq, batch.last_seq), (1500, 1, 1500))
        records = self.events(batch)
        self.assertEqual(len(records), 1500)
        self.assertEqual([event["id"] for event in records],
                         [batch.stream_id + ":" + str(seq) for seq in range(1, 1501)])
        self.assertEqual(batch.sha256, hashlib.sha256(batch.payload).hexdigest())
        self.assertEqual(batch.manifest["bytes"], len(batch.payload))
        self.assertTrue(batch.payload.endswith(b"\n"))
        with self.assertRaises(AttributeError):
            batch.batch_id = "changed"
        status = export.export_status(self.path)
        self.assertEqual((status["unexported_events"], status["available_events"]), (4090, 2590))

    def _legacy_capture(self, count):
        # Construct an actual v1 SQLite fixture using the historical activation
        # schema; only the setup constants differ, never the tested execution.
        self.add_protocol_fixtures(count)
        old_sql = export._OBJECTS[export.META].replace(
            "CHECK(trigger_count=4090)", "CHECK(trigger_count=4115)")
        with patch.object(export, "TRIGGER_COUNT", 4115), patch.dict(
                export._OBJECTS, {export.META: old_sql}):
            return export.enable_capture(self.path)

    def _immutable_capture_rows(self):
        with closing(sqlite3.connect(self.path)) as conn:
            return {table: conn.execute('SELECT * FROM ' + table + ' ORDER BY rowid').fetchall()
                    for table in (export.META, export.EVENTS, export.CONTEXT, "samples", "models")}

    def test_legacy_activation_4096_bootstrap_is_ready_without_rewriting_history(self):
        activated = self._legacy_capture(4096)
        before = self._immutable_capture_rows()
        status = export.export_status(self.path)
        self.assertEqual(status["trigger_count"], 4090)
        self.assertEqual(status["capture_trigger_count"], 4115)
        self.assertEqual(status["stream_id"], activated["stream_id"])
        self.assertEqual(status["available_events"], 4096)
        batch = export.prepare_batch(self.path)
        self.assertIsNotNone(batch)
        self.assertEqual((batch.record_count, batch.first_seq, batch.last_seq), (1500, 1, 1500))
        self.assertEqual(batch.manifest["legacy_event_count"], 1500)
        self.assertEqual(export.prepare_batch(self.path), batch)
        self.assertEqual(export.export_status(self.path)["available_events"], 2596)
        self.assertEqual(self._immutable_capture_rows(), before)

    def test_legacy_pending_payload_and_context_survive_new_threshold(self):
        self._legacy_capture(4115)
        with patch.object(export, "TRIGGER_COUNT", 4115):
            pending = export.prepare_batch(self.path)
        before = self._immutable_capture_rows()
        self.assertEqual(export.prepare_batch(self.path), pending)
        self.assertEqual(export.read_batch(self.path, pending.batch_id), pending)
        self.assertEqual(self._immutable_capture_rows(), before)

    def test_actual_locallearner_retention_ack_and_next_threshold(self):
        """Actual timed Python work and actual _record retention, no bulk SQL."""
        export.enable_capture(self.path)
        key = scope_key(stage="test_real_retention_work")
        for _ in range(4115):
            value, receipt = self.learner.execute(key, lambda _: sum(range(8)))
            self.assertEqual(value, 28)
            self.assertNotIn("store_error", receipt)
        status = export.export_status(self.path)
        self.assertEqual((status["total_events"], status["source_samples"]), (4115, MAX_SAMPLES))
        batch = export.prepare_batch(self.path)
        self.assertEqual(self.events(batch)[0]["raw"]["source_fields"]["id"], 1)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT MIN(id) FROM samples").fetchone()[0], 20)
        receipt = self.fixture_receipt(batch)
        export.acknowledge_batch(self.path, batch.batch_id, batch.sha256, receipt)
        status = export.export_status(self.path)
        self.assertEqual((status["acknowledged_events"], status["unexported_events"],
                          status["available_events"], status["source_samples"]), (1500, 2615, 2615, 4096))
        self.assertIsNone(export.prepare_batch(self.path))
        export.acknowledge_batch(self.path, batch.batch_id, batch.sha256, receipt)
        for _ in range(1474):
            _, result = self.learner.execute(key, lambda _: sum(range(8)))
            self.assertNotIn("store_error", result)
        self.assertIsNone(export.prepare_batch(self.path))
        _, result = self.learner.execute(key, lambda _: sum(range(8)))
        self.assertNotIn("store_error", result)
        status = export.export_status(self.path)
        self.assertEqual((status["total_events"], status["unexported_events"], status["source_samples"]),
                         (5590, 4090, 4096))
        next_batch = export.prepare_batch(self.path)
        self.assertEqual((next_batch.first_seq, next_batch.last_seq), (1501, 3000))
        self.assertNotEqual(next_batch.batch_id, batch.batch_id)

    def test_pending_retry_and_interpreter_restart_keep_exact_bytes(self):
        first = self.pending()
        self.add_protocol_fixtures(19)
        second = export.prepare_batch(self.path)
        self.assertEqual(second, first)
        script = ("import json,sys; from software_gpu.training.learning_export import prepare_batch; "
                  "b=prepare_batch(sys.argv[1]); print(json.dumps({'id':b.batch_id,'sha':b.sha256,"
                  "'payload':b.payload.hex(),'manifest':b.manifest}))")
        completed = subprocess.run([sys.executable, "-c", script, str(self.path)], cwd=PROJECT,
                                   capture_output=True, text=True, timeout=30)
        self.assertEqual(completed.returncode, 0, completed.stderr)
        observed = json.loads(completed.stdout)
        self.assertEqual((observed["id"], observed["sha"], bytes.fromhex(observed["payload"]),
                          observed["manifest"]), (first.batch_id, first.sha256, first.payload, first.manifest))

    def test_two_concurrent_preparers_get_one_pending_batch(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(4115)
        barrier = threading.Barrier(2)
        def prepare():
            barrier.wait(timeout=10)
            return export.prepare_batch(self.path)
        with ThreadPoolExecutor(max_workers=2) as workers:
            a, b = [future.result(timeout=30) for future in [workers.submit(prepare), workers.submit(prepare)]]
        self.assertEqual(a, b)
        status = export.export_status(self.path)
        self.assertEqual(status["pending_batch"]["batch_id"], a.batch_id)
        self.assertEqual(status["available_events"], 2615)

    def test_real_learning_writer_can_commit_during_actual_batch_assembly(self):
        """A profiler observes the real boundary; no connection/function is replaced."""
        export.enable_capture(self.path)
        self.add_protocol_fixtures(4115)
        calls, errors, threads = [], [], []
        entered = False
        previous_profile = sys.getprofile()
        assembly_code = export._assemble_batch.__code__

        def writer():
            try:
                calls.append(self.learner.execute(scope_key(stage="test_concurrent_actual_work"),
                                                  lambda _: sum(range(16))))
            except BaseException as exc:
                errors.append(exc)

        def observe_assembly(frame, event, result):
            nonlocal entered
            if not entered and event == "call" and frame.f_code is assembly_code:
                entered = True
                thread = threading.Thread(target=writer)
                threads.append(thread)
                thread.start()
                # The actual LocalLearner SQLite timeout detects a held export
                # write lock. This join is synchronization, not a speed threshold.
                thread.join(timeout=10)

        sys.setprofile(observe_assembly)
        try:
            batch = export.prepare_batch(self.path)
        finally:
            sys.setprofile(previous_profile)
            for thread in threads:
                thread.join(timeout=10)
        self.assertTrue(entered)
        self.assertFalse(any(thread.is_alive() for thread in threads))
        self.assertEqual(errors, [])
        self.assertEqual(len(calls), 1)
        self.assertEqual(calls[0][0], 120)
        self.assertNotIn("store_error", calls[0][1])
        self.assertEqual(batch.record_count, 1500)
        self.assertEqual((batch.first_seq, batch.last_seq), (1, 1500))
        status = export.export_status(self.path)
        self.assertEqual((status["total_events"], status["available_events"]), (4116, 2616))

    def test_old_writer_connection_and_rollback_preserve_capture_causality(self):
        with closing(sqlite3.connect(self.path)) as old:
            old.execute(SAMPLE_INSERT, FIXTURE_ROW)
            old.rollback()  # Cache the pre-enable write statement, with no row retained.
            export.enable_capture(self.path)
            inserted = old.execute(SAMPLE_INSERT, FIXTURE_ROW)
            self.assertEqual(inserted.lastrowid, 1)
            old.commit()
            self.assertEqual(export.export_status(self.path)["total_events"], 1)
            old.execute("BEGIN IMMEDIATE")
            old.execute("INSERT INTO models(scope,runs,pairs,reference_ns,candidate_ns,log_gain,recent_wins,blocked) "
                        "VALUES(?,1,0,100,NULL,NULL,0,0)", (FIXTURE_SCOPE,))
            old.execute(SAMPLE_INSERT, FIXTURE_ROW)
            old.rollback()
        self.assertEqual(export.export_status(self.path)["total_events"], 1)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM samples").fetchone()[0], 1)
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM models").fetchone()[0], 0)

    def test_crash_after_prepare_commit_retains_batch_and_uncommitted_source_is_rolled_back(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(4115)
        checkpoint = self.root / "child-checkpoint.json"
        script = ("import json,os,sys; from pathlib import Path; "
                  "from software_gpu.training.learning_export import prepare_batch; "
                  "b=prepare_batch(sys.argv[1]); Path(sys.argv[2]).write_text(json.dumps(b.manifest)); os._exit(23)")
        done = subprocess.run([sys.executable, "-c", script, str(self.path), str(checkpoint)],
                              cwd=PROJECT, capture_output=True, timeout=30)
        self.assertEqual(done.returncode, 23, done.stderr)
        self.assertEqual(export.prepare_batch(self.path).manifest, json.loads(checkpoint.read_text()))
        crash = ("import os,sqlite3,sys; c=sqlite3.connect(sys.argv[1]); c.execute('BEGIN IMMEDIATE'); "
                 "c.execute('INSERT INTO samples(scope,outcome,served,reference_ns) VALUES(?,?,?,?)',"
                 " ('{}','observe','reference',1)); os._exit(24)")
        done = subprocess.run([sys.executable, "-c", crash, str(self.path)], cwd=PROJECT,
                              capture_output=True, timeout=30)
        self.assertEqual(done.returncode, 24, done.stderr)
        self.assertEqual(export.export_status(self.path)["total_events"], 4115)
        self.assertEqual(export.export_status(self.path)["source_samples"], 4115)

    def test_wrong_digest_or_unverified_remote_receipt_cannot_ack(self):
        batch = self.pending()
        cases = []
        good = self.fixture_receipt(batch)
        cases.append(("0" * 64, good))
        for key, value in (("sha256", "0" * 64), ("readback_verified", False),
                           ("readback_verified", "true"), ("target", ""), ("uri", "")):
            wrong = dict(good)
            wrong[key] = value
            cases.append((batch.sha256, wrong))
        for digest, receipt in cases:
            with self.subTest(digest=digest, receipt=receipt):
                with self.assertRaises(export.ExportError):
                    export.acknowledge_batch(self.path, batch.batch_id, digest, receipt)
                status = export.export_status(self.path)
                self.assertEqual(status["acknowledged_events"], 0)
                self.assertEqual(status["pending_batch"], batch.manifest)

    def test_outbox_and_reserved_bytes_are_append_only_even_with_replace(self):
        batch = self.pending()
        with closing(sqlite3.connect(self.path)) as conn:
            for statement in (
                f"UPDATE {export.EVENTS} SET raw_json=raw_json WHERE event_seq=1",
                f"DELETE FROM {export.EVENTS} WHERE event_seq=1",
                f"INSERT OR REPLACE INTO {export.EVENTS} SELECT * FROM {export.EVENTS} WHERE event_seq=1",
                f"DELETE FROM {export.ASSIGNMENTS} WHERE event_seq=1",
                f"UPDATE {export.BATCHES} SET payload=X'00'",
                f"DELETE FROM {export.BATCHES}",
                f"INSERT OR REPLACE INTO {export.BATCHES} SELECT * FROM {export.BATCHES}",
            ):
                with self.subTest(statement=statement):
                    with self.assertRaises(sqlite3.IntegrityError):
                        conn.execute(statement)
                    conn.rollback()
        self.assertEqual(export.read_batch(self.path, batch.batch_id), batch)
        self.assertEqual(export.export_status(self.path)["total_events"], 4115)

    def test_real_refiner_state_transitions_exclude_rest_and_noop_updates(self):
        export.enable_capture(self.path)
        refiner = CoordinateRefiner(self.learner)
        self.addCleanup(refiner.close)
        vertices, faces = make_fixture(2, .4)
        def draw(settings):
            with patch.dict(os.environ, {"ARE_LEARNING_DB": "off"}):
                frame = Framebuffer(24, 24)
                renderer = SoftwareRasterizer(frame, tile_size=settings["tile"], num_threads=1)
            try:
                renderer.draw_mesh(vertices, faces, FlatShader())
                self.assertTrue((frame.depth_buffer < 1).any())
                return frame.color_buffer.tobytes() + frame.depth_buffer.tobytes()
            finally:
                renderer.executor.shutdown(wait=True)
        key = scope_key(stage="test_real_refiner_raster")
        states = []
        for _ in range(2):
            output, receipt = refiner.run(key, {"tile": 8}, {"tile": (8, 16)}, draw,
                                          lambda data: hashlib.sha256(data).hexdigest())
            self.assertTrue(output)
            self.assertEqual(receipt["outcome"], "sampling")
            with closing(sqlite3.connect(self.path)) as conn:
                states.append(conn.execute("SELECT state FROM coordinate_search_v1 WHERE scope=?", (key,)).fetchone()[0])
        self.assertEqual(export.export_status(self.path)["coordinate_events"], 2)
        with closing(sqlite3.connect(self.path)) as conn, conn:
            conn.execute("UPDATE coordinate_search_v1 SET rest=rest+1 WHERE scope=?", (key,))
            conn.execute("UPDATE coordinate_search_v1 SET state=state,rest=rest+1 WHERE scope=?", (key,))
        self.assertEqual(export.export_status(self.path)["coordinate_events"], 2)
        self.add_protocol_fixtures(4113)
        first, second = self.events(export.prepare_batch(self.path))[:2]
        self.assertEqual((first["event_kind"], second["event_kind"]),
                         ("coordinate_state_transition", "coordinate_state_transition"))
        self.assertEqual((first["capture_kind"], second["capture_kind"]),
                         ("coordinate_insert", "coordinate_state_update"))
        self.assertIsNone(first["raw"]["before"])
        self.assertEqual(first["raw"]["after"]["state"], states[0])
        self.assertEqual(second["raw"]["before"]["state"], states[0])
        self.assertEqual(second["raw"]["after"]["state"], states[1])
        self.assertEqual(second["provenance"]["coordinate_semantics"],
                         "raw_state_transition_not_individual_ab_pairs")

    def test_real_display_bloom_captures_weight_changes_without_altering_pixels_or_retention(self):
        export.enable_capture(self.path)
        frame = Framebuffer(24, 24)
        frame.clear(35, 40, 45, 255, .75)
        frame.color_buffer[8:16, 8:16, :3] = [220, 190, 140]
        with patch.dict(os.environ, {"ARE_LEARNING_DB": "off"}):
            reference = apply_display_bloom(frame)
        with patch.dict(os.environ, {"ARE_LEARNING_DB": str(self.path)}):
            observed = apply_display_bloom(frame)
            repeated = apply_display_bloom(frame)
        for result in (observed, repeated):
            self.assertEqual(result.color_buffer.tobytes(), reference.color_buffer.tobytes())
            self.assertEqual(result.depth_buffer.tobytes(), reference.depth_buffer.tobytes())
        self.assertEqual(observed.bloom_quality["weight_state"], "fitted")
        self.assertEqual(repeated.bloom_quality["weight_state"], "reused")
        key, step = observed.bloom_quality["frame_key"], observed.bloom_quality["gain_step"]
        self.assertEqual(export.export_status(self.path)["bloom_events"], 1)
        _quality_weight(self.path, key, step)  # Actual production UPSERT of an unchanged weight.
        self.assertEqual(export.export_status(self.path)["bloom_events"], 1)
        changed = step - 1 if step > 0 else 1
        _quality_weight(self.path, key, changed)
        status = export.export_status(self.path)
        self.assertEqual(status["bloom_events"], 2)
        self.add_protocol_fixtures(4115 - status["total_events"])
        batch = export.prepare_batch(self.path)
        events = [row for row in self.events(batch) if row["event_kind"] == "bloom_weight_transition"]
        self.assertEqual(len(events), 2)
        self.assertEqual([row["capture_kind"] for row in events], ["bloom_insert", "bloom_gain_update"])
        self.assertIsNone(events[0]["raw"]["before"])
        self.assertEqual(events[0]["raw"]["after"], {"frame_key": key, "gain_step": step})
        self.assertEqual(events[1]["raw"]["before"], {"frame_key": key, "gain_step": step})
        self.assertEqual(events[1]["raw"]["after"], {"frame_key": key, "gain_step": changed})
        for event in events:
            self.assertIsNone(event["scope"])
            self.assertIsNone(event["provenance"]["source_revision"])
            self.assertEqual(event["provenance"]["scope_status"], "not_stored_in_bloom_weights")
        # Protocol-only keys exercise the existing real 128-row source retention.
        for number in range(129):
            _quality_weight(self.path, "protocol-fixture-retention-" + str(number), 1)
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertEqual(conn.execute("SELECT COUNT(*) FROM bloom_weights").fetchone()[0], 128)
            self.assertIsNone(conn.execute("SELECT 1 FROM bloom_weights WHERE frame_key=?", (key,)).fetchone())
        self.assertEqual(export.export_status(self.path)["bloom_events"], 131)
        self.assertEqual(export.prepare_batch(self.path), batch)

    def test_invalid_scope_is_retained_and_prepare_fails_without_reservation(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(1, row=("{invalid json", *FIXTURE_ROW[1:]))
        self.add_protocol_fixtures(4114)
        with self.assertRaises(export.ExportError):
            export.prepare_batch(self.path)
        status = export.export_status(self.path)
        self.assertEqual((status["total_events"], status["available_events"]), (4115, 4115))
        self.assertIsNone(status["pending_batch"])

    def test_infinite_source_value_is_retained_and_prepare_fails_closed(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(1, row=(FIXTURE_SCOPE, "observe", "reference", float("inf"), None, None, None))
        self.add_protocol_fixtures(4114)
        with self.assertRaises(export.ExportError):
            export.prepare_batch(self.path)
        self.assertEqual(export.export_status(self.path)["available_events"], 4115)
        self.assertIsNone(export.export_status(self.path)["pending_batch"])

    def test_sqlite_real_values_roundtrip_exactly_in_context_legacy_and_live_capture(self):
        """Precision fixtures exercise actual SQLite REALs, not measured timings."""
        def exact_model(observed, expected):
            self.assertEqual(observed, expected)
            for name in ("reference_ns", "candidate_ns", "log_gain"):
                # Compare the source SELECT's binary64 value, including any
                # normalization SQLite already performed while storing -0.0.
                self.assertEqual(struct.pack(">d", observed[name]), struct.pack(">d", expected[name]))

        for number, value in enumerate((1.2345678901234567, 0.10000000000000002,
                                         1.7976931348623157e308, 5e-324, -0.0)):
            with self.subTest(value=value):
                path = self.root / ("real-precision-" + str(number) + ".sqlite3")
                LocalLearner(path)
                with closing(sqlite3.connect(path)) as conn, conn:
                    conn.execute("INSERT INTO models(scope,runs,pairs,reference_ns,candidate_ns,log_gain,"
                                 "recent_wins,blocked) VALUES(?,1,0,?,?,?,0,0)",
                                 (FIXTURE_SCOPE, value, value, value))
                    conn.execute(SAMPLE_INSERT, FIXTURE_ROW)
                    conn.row_factory = sqlite3.Row
                    original = dict(conn.execute("SELECT * FROM models").fetchone())
                export.enable_capture(path)
                context = export.read_context(path)
                with self.subTest(boundary="activation_context", value=value):
                    exact_model(context["records"][0]["raw"], original)
                with closing(sqlite3.connect(path)) as conn, conn:
                    conn.execute("UPDATE models SET runs=2")
                    conn.executemany(SAMPLE_INSERT, (FIXTURE_ROW for _ in range(4114)))
                rows = self.events(export.prepare_batch(path))
                with self.subTest(boundary="legacy_bootstrap", value=value):
                    self.assertEqual(rows[0]["capture_kind"], "legacy_bootstrap")
                    exact_model(rows[0]["raw"]["model_at_capture"], original)
                with self.subTest(boundary="live_capture", value=value):
                    self.assertEqual(rows[1]["capture_kind"], "sample_insert")
                    exact_model(rows[1]["raw"]["model_at_capture"], dict(original, runs=2))

    def test_nan_binding_preserves_actual_sql_null_and_marks_unknown_origin(self):
        export.enable_capture(self.path)
        self.add_protocol_fixtures(1, row=(FIXTURE_SCOPE, "observe", "reference", float("nan"), None, None, None))
        self.add_protocol_fixtures(4114)
        first = self.events(export.prepare_batch(self.path))[0]
        with closing(sqlite3.connect(self.path)) as conn:
            self.assertIsNone(conn.execute("SELECT reference_ns FROM samples WHERE id=1").fetchone()[0])
        self.assertIsNone(first["raw"]["source_fields"]["reference_ns"])
        self.assertIn("origin_unknown", first["provenance"]["null_semantics"])

    def test_write_batch_retries_identically_rejects_aliases_and_conflicting_bytes(self):
        batch = self.pending()
        result = export.write_batch(batch, self.root / "archive", source_path=self.path)
        data, manifest = Path(result["jsonl_path"]), Path(result["manifest_path"])
        self.assertEqual(data.read_bytes(), batch.payload)
        self.assertEqual(json.loads(manifest.read_text()), batch.manifest)
        self.assertEqual(export.write_batch(batch, data.parent, source_path=self.path), result)
        manifest.unlink()  # Real partial-publication state: JSONL exists, manifest is missing.
        self.assertEqual(export.write_batch(batch, data.parent, source_path=self.path), result)
        self.assertEqual(json.loads(manifest.read_text()), batch.manifest)
        data.write_bytes(b"conflicting protocol-test bytes\n")
        with self.assertRaises(export.ExportError):
            export.write_batch(batch, data.parent, source_path=self.path)
        data.unlink()
        os.link(self.path, data)
        before = self.path.read_bytes()
        with self.assertRaises(export.ExportError):
            export.write_batch(batch, data.parent, source_path=self.path)
        self.assertEqual(self.path.read_bytes(), before)
        self.assertEqual(export.export_status(self.path)["pending_batch"], batch.manifest)
        data.unlink()
        data.write_bytes(batch.payload)
        manifest.unlink()
        os.link(self.path, manifest)
        with self.assertRaises(export.ExportError):
            export.write_batch(batch, data.parent, source_path=self.path)
        self.assertEqual(self.path.read_bytes(), before)

    def test_cli_enable_prepare_status_ack_uses_actual_artifacts(self):
        self.assertFalse(self.cli("status", "--db", str(self.path))["enabled"])
        self.assertTrue(self.cli("enable", "--db", str(self.path))["enabled"])
        self.assertEqual(self.cli("prepare", "--db", str(self.path))["status"], "below_threshold")
        self.add_protocol_fixtures(4115)
        prepared = self.cli("prepare", "--db", str(self.path), "--output-dir", str(self.root / "cli"))
        payload = Path(prepared["jsonl_path"]).read_bytes()
        self.assertEqual(hashlib.sha256(payload).hexdigest(), prepared["sha256"])
        self.assertEqual(len(payload.splitlines()), 1500)
        batch = export.prepare_batch(self.path)
        receipt_path = self.root / "remote-protocol-fixture.json"
        receipt_path.write_text(json.dumps(self.fixture_receipt(batch)), encoding="utf-8")
        self.cli("ack", "--db", str(self.path), "--batch-id", batch.batch_id,
                 "--sha256", "0" * 64, "--remote-receipt", str(receipt_path), expected=2)
        self.cli("ack", "--db", str(self.path), "--batch-id", batch.batch_id,
                 "--sha256", batch.sha256, "--remote-receipt", str(receipt_path))
        self.assertEqual(self.cli("status", "--db", str(self.path))["unexported_events"], 2615)


if __name__ == "__main__":
    unittest.main()
