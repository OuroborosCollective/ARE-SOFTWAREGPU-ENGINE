"""Regression cases for persisted decisions and publication of real color/depth buffers."""
from contextlib import closing
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from software_gpu.benchmarks.compare_layered_frames import quad
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.learned_tiles import fingerprint
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.learning import LocalLearner, MIN_PAIRS
from software_gpu.tests.refinement_clock import scheduled_operation
from software_gpu.refinement import BETWEEN_TRIALS, MAX_PROFILES, PIN_TABLE, TABLE, CoordinateRefiner, read_profiles


class RefinementAuthorityTests(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "learn.db"
        environment = patch.dict(os.environ, ARE_LEARNING_DB=str(self.path), ARE_REFINEMENT_MODE="learn")
        environment.start()
        self.addCleanup(environment.stop)
        self.store = LocalLearner(self.path)
        self.scope = '{"scene":"probe"}'
        self.defaults = {"level": 0}
        self.levels = {"level": (0, 1)}
        self.source = Framebuffer(112, 80)
        self.source.clear(31, 5, 151, 255, .75)

    def equivalent(self, settings):
        return self.source.copy()

    def request(self, refiner, operation=None, scope=None):
        return refiner.run(scope or self.scope, self.defaults, self.levels,
                           operation or self.equivalent, fingerprint)

    def approve(self):
        writer = CoordinateRefiner(self.store)
        with scheduled_operation("software_gpu.refinement.perf_counter_ns", self.equivalent,
                                 lambda s: 100 if s == self.defaults else 10) as draw:
            for _ in range(8):
                _, step = self.request(writer, draw)
        self.assertEqual(step["outcome"], "accepted")
        return writer

    def reader(self):
        with patch.dict(os.environ, ARE_REFINEMENT_MODE="apply"):
            return CoordinateRefiner(LocalLearner(self.path, create=False, apply_only=True))

    def fail_refined(self, settings):
        if settings != self.defaults:
            raise ValueError("controlled failure on a later input")
        return self.source.copy()

    def finish_cooldown(self, writer):
        for _ in range(BETWEEN_TRIALS):
            self.assertEqual(self.request(writer)[1]["outcome"], "serving")

    def test_correct_default_challenger_is_served_and_bad_incumbent_revoked(self):
        writer = self.approve()
        self.finish_cooldown(writer)

        def changed(settings):
            frame = self.source.copy()
            if settings != self.defaults:
                frame.depth_buffer[3, 5] = .125
            return frame

        result, step = self.request(writer, changed)
        self.assertEqual(fingerprint(result), fingerprint(self.source))
        self.assertEqual((step["outcome"], step["settings"]), ("revoked", self.defaults))
        state, = read_profiles(self.store)
        self.assertIsNone(state["approval"])
        self.assertEqual(state["blocked"], [{"level": 1}])
        self.assertEqual(state["history"][-1]["baseline_hash"], fingerprint(self.source))
        self.assertEqual(self.request(self.reader(), changed)[1]["outcome"], "fixed")

    def test_independent_default_arbitrates_between_two_refined_settings(self):
        self.levels = {"level": (0, 1, 2)}
        writer = self.approve()
        self.finish_cooldown(writer)
        calls = []

        def changed(settings):
            calls.append(settings["level"])
            frame = self.source.copy()
            frame.depth_buffer[3, 5] -= .125 * settings["level"]
            return frame

        result, step = self.request(writer, changed)
        self.assertEqual(calls, [1, 2, 0])
        self.assertEqual(fingerprint(result), fingerprint(self.source))
        state, = read_profiles(self.store)
        self.assertEqual(step["outcome"], "revoked")
        self.assertCountEqual(state["blocked"], [{"level": 1}, {"level": 2}])

    def test_apply_remembers_its_failure_after_working_set_eviction(self):
        self.approve()
        reader = self.reader()
        before = read_profiles(self.store)
        self.assertEqual(self.request(reader, self.fail_refined)[1]["outcome"], "fallback")
        for i in range(64):
            self.request(reader, scope=json.dumps({"evict": i}))
        seen = []

        def observe(settings):
            seen.append(settings["level"])
            return self.fail_refined(settings)

        frame, step = self.request(reader, observe)
        self.assertEqual(seen, [0])
        self.assertEqual(step["outcome"], "fixed")
        self.assertEqual(fingerprint(frame), fingerprint(self.source))
        self.assertEqual(read_profiles(self.store), before)

    def test_open_apply_renderer_observes_another_writers_revocation(self):
        writer = self.approve()
        reader = self.reader()
        self.assertEqual(self.request(reader)[1]["outcome"], "applied")
        self.assertEqual(self.request(writer, self.fail_refined)[1]["outcome"], "revoked")
        before = read_profiles(self.store)
        self.assertEqual(self.request(reader)[1]["outcome"], "fixed")
        self.assertEqual(read_profiles(self.store), before)

    def test_apply_refreshes_after_database_replacement(self):
        self.approve()
        reader = self.reader()
        self.assertEqual(self.request(reader)[1]["outcome"], "applied")
        replacement = self.path.with_name("fresh.db")
        LocalLearner(replacement)
        os.replace(replacement, self.path)
        self.assertEqual(self.request(reader)[1]["outcome"], "fixed")
        self.assertEqual(read_profiles(self.store), [])

    def test_matching_incumbent_remains_approved_when_a_third_policy_disagrees(self):
        self.levels = {"level": (0, 1, 2)}
        writer = self.approve()
        self.finish_cooldown(writer)

        def changed(settings):
            frame = self.source.copy()
            if settings["level"] == 2:
                frame.color_buffer[2, 4, 0] = 15
            return frame

        result, step = self.request(writer, changed)
        self.assertEqual(step["outcome"], "mismatch")
        self.assertEqual(fingerprint(result), fingerprint(self.source))
        state, = read_profiles(self.store)
        self.assertEqual(state["settings"], {"level": 1})
        self.assertEqual(state["blocked"], [{"level": 2}])
        self.assertEqual(state["history"][-1]["baseline_hash"], fingerprint(self.source))

    def test_legacy_store_is_readable_without_writes_and_old_pins_are_repaired(self):
        writer = self.approve()
        with closing(sqlite3.connect(self.path)) as db:
            approved, = db.execute(f"SELECT state FROM {TABLE}").fetchone()
        self.assertEqual(self.request(writer, self.fail_refined)[1]["outcome"], "revoked")
        with closing(sqlite3.connect(self.path)) as db:
            revoked, = db.execute(f"SELECT state FROM {TABLE}").fetchone()

        # The previous schema had no rest column and retained pins after revocation.
        self.path = self.path.with_name("legacy.db")
        self.store = LocalLearner(self.path)
        other = '{"scene":"revoked"}'
        disputed = '{"scene":"disputed"}'
        old_dispute = dict(json.loads(approved), blocked=[self.defaults])
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute(f"CREATE TABLE {TABLE}(id INTEGER PRIMARY KEY AUTOINCREMENT, scope TEXT UNIQUE,"
                       " revision INTEGER NOT NULL, state TEXT NOT NULL)")
            db.execute(f"CREATE TABLE {PIN_TABLE}(profile_id INTEGER PRIMARY KEY)")
            db.executemany(f"INSERT INTO {TABLE}(scope,revision,state) VALUES(?,?,?)",
                           [(self.scope, 8, approved), (other, 9, revoked), (disputed, 9, json.dumps(old_dispute))])
            db.executemany(f"INSERT INTO {PIN_TABLE}(profile_id) VALUES(?)", [(1,), (2,), (3,)])
        reader = self.reader()
        self.assertEqual(self.request(reader)[1]["outcome"], "applied")
        self.assertEqual(self.request(reader, scope=other)[1]["outcome"], "fixed")
        self.assertEqual(self.request(reader, scope=disputed)[1]["outcome"], "fallback")
        self.assertTrue(all(row["rest_remaining"] is None for row in read_profiles(self.store)))
        with closing(sqlite3.connect(self.path)) as db:
            self.assertNotIn("rest", [r[1] for r in db.execute(f"PRAGMA table_info({TABLE})")])
            self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {PIN_TABLE}").fetchone(), (3,))
        migrated = CoordinateRefiner(self.store)
        _, step = self.request(migrated, scope=other)
        self.assertEqual((step["outcome"], step["settings"]), ("serving", self.defaults))
        self.assertEqual(self.request(migrated, scope=disputed)[1]["outcome"], "revoked")
        corrected = next(row for row in read_profiles(self.store) if row["scope"] == json.loads(disputed))
        self.assertEqual((corrected["settings"], corrected["blocked"]), (self.defaults, [{"level": 1}]))
        with closing(sqlite3.connect(self.path)) as db:
            self.assertIn("rest", [r[1] for r in db.execute(f"PRAGMA table_info({TABLE})")])
            self.assertEqual(db.execute(f"SELECT profile_id FROM {PIN_TABLE}").fetchall(), [(1,)])

    def test_conflicting_probe_cannot_publish_the_revoked_incumbent(self):
        self.levels = {"level": (0, 1, 2)}
        old_writer = self.approve()
        self.finish_cooldown(old_writer)
        new_writer = CoordinateRefiner(self.store)
        seen = []

        def overlap(settings):
            if not seen:
                seen.append(self.request(new_writer, self.fail_refined)[1]["outcome"])
            frame = self.source.copy()
            if settings != self.defaults:
                frame.depth_buffer[3, 5] = .125
            return frame

        frame, step = self.request(old_writer, overlap)
        self.assertEqual(seen, ["revoked"])
        self.assertEqual((step["outcome"], step["settings"]), ("uncommitted", self.defaults))
        self.assertEqual(fingerprint(frame), fingerprint(self.source))

    def test_revocation_removes_retention_pin_and_preserves_exploration_limit(self):
        writer = self.approve()
        self.assertEqual(self.request(writer, self.fail_refined)[1]["outcome"], "revoked")
        for i in range(MAX_PROFILES + 1):
            self.request(writer, scope=json.dumps({"new": i}))
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {PIN_TABLE}").fetchone()[0], 0)
            self.assertEqual(db.execute(f"SELECT COUNT(*) FROM {TABLE}").fetchone()[0], MAX_PROFILES)
            self.assertIsNone(db.execute(f"SELECT 1 FROM {TABLE} WHERE scope=?", (self.scope,)).fetchone())

    def test_remaining_cooldown_survives_restarts_and_is_consumed_once(self):
        self.approve()
        self.assertEqual(read_profiles(self.store)[0]["rest_remaining"], BETWEEN_TRIALS)
        self.assertEqual(self.request(self.reader())[1]["outcome"], "applied")
        self.assertEqual(read_profiles(self.store)[0]["rest_remaining"], BETWEEN_TRIALS)
        for _ in range(BETWEEN_TRIALS):
            _, step = self.request(CoordinateRefiner(self.store))
            self.assertEqual(step["outcome"], "serving")
        self.assertEqual(read_profiles(self.store)[0]["rest_remaining"], 0)
        _, step = self.request(CoordinateRefiner(self.store))
        self.assertEqual((step["outcome"], step["pair"]), ("sampling", 1))

    def test_failed_revocation_is_remembered_until_it_can_commit(self):
        writer = self.approve()
        self.finish_cooldown(writer)
        with closing(sqlite3.connect(self.path)) as locked:
            locked.execute("BEGIN IMMEDIATE")
            frame, step = self.request(writer, self.fail_refined)
            self.assertEqual((step["outcome"], fingerprint(frame)), ("uncommitted", fingerprint(self.source)))
            locked.rollback()
        # A concurrent probe advances the revision without changing this approval.
        self.assertEqual(self.request(CoordinateRefiner(self.store))[1]["outcome"], "sampling")
        calls = []

        def observe(settings):
            calls.append(settings["level"])
            return self.source.copy()

        result, retried = self.request(writer, observe)
        self.assertEqual(calls, [0])
        self.assertEqual((retried["outcome"], fingerprint(result)), ("revoked", fingerprint(self.source)))
        self.assertIsNone(read_profiles(self.store)[0]["approval"])

    def test_failed_revocation_cannot_overwrite_a_different_new_approval(self):
        self.levels = {"level": (0, 1, 2)}
        writer = self.approve()
        self.finish_cooldown(writer)
        with closing(sqlite3.connect(self.path)) as locked:
            locked.execute("BEGIN IMMEDIATE")
            self.assertEqual(self.request(writer, self.fail_refined)[1]["outcome"], "uncommitted")
            locked.rollback()
        other = CoordinateRefiner(self.store)
        with scheduled_operation("software_gpu.refinement.perf_counter_ns", self.equivalent,
                                 lambda s: 100 if s["level"] == 1 else 10) as draw:
            for _ in range(8):
                _, step = self.request(other, draw)
        self.assertEqual(step["outcome"], "accepted")
        frame, next_use = self.request(writer)
        self.assertEqual((next_use["settings"], next_use["outcome"]), ({"level": 2}, "serving"))
        self.assertEqual(fingerprint(frame), fingerprint(self.source))
        self.assertEqual(read_profiles(self.store)[0]["settings"], {"level": 2})

    def test_generic_apply_blocks_only_the_scope_whose_candidate_failed(self):
        keys = ['{"generic":1}', '{"generic":2}']
        with scheduled_operation("software_gpu.learning.perf_counter_ns", lambda _: self.source.copy(),
                                 lambda alternative: 10 if alternative else 100) as draw:
            for key in keys:
                for _ in range(MIN_PAIRS):
                    self.store.execute(key, draw, fingerprint)
        before = self.store.samples()
        reader = LocalLearner(self.path, create=False, apply_only=True)
        calls = []

        def fails_if_preferred(alternative):
            calls.append(alternative)
            if alternative:
                raise ValueError("controlled input")
            return self.source.copy()

        with self.assertWarns(RuntimeWarning):
            _, first = reader.execute(keys[0], fails_if_preferred, fingerprint)
        self.assertEqual((first["outcome"], calls), ("candidate-error", [True, False]))
        calls.clear()
        _, second = reader.execute(keys[0], fails_if_preferred, fingerprint)
        self.assertEqual((second["outcome"], calls), ("fixed", [False]))
        _, unaffected = reader.execute(keys[1], lambda _: self.source.copy(), fingerprint)
        self.assertEqual(unaffected["outcome"], "applied")
        self.assertEqual(self.store.samples(), before)

    def test_instance_shader_overrides_stay_on_the_ordinary_frame_path(self):
        from software_gpu.graphics.batch_shader import VertexColorShader
        from software_gpu.research.layered_frame import LayeredFrameRenderer

        for field in ("vertex_shader", "fragment_shader", "fragment_shader_batch",
                      "batch_fragment_equivalent_to", "vertex_preparation_equivalent_to"):
            with self.subTest(field=field):
                vertices, faces, shader = quad(0, 0, .8, .2, .5)
                setattr(shader, field, getattr(VertexColorShader(), field))
                renderer = LayeredFrameRenderer(31, 31)
                try:
                    for _ in range(2):
                        frame, step = renderer.render([(vertices, faces, shader)])
                        self.assertEqual(step["route"], "ordinary")
                        self.assertGreater(np.count_nonzero(frame.depth_buffer < 1), 0)
                finally:
                    renderer.close()

    def test_whole_stream_totals_include_both_renderer_startups(self):
        from software_gpu.benchmarks.compare_frame_refinement import compare

        result = compare(size=16, frames=8)
        self.assertEqual(result["protocol"], "are.frame-refinement.v2")
        for entry in result["cases"].values():
            nets = []
            for phase in (entry, entry["frozen"]):
                startup = phase["startup_ns_fixed_tuned"]
                self.assertTrue(all(value > 0 for value in startup))
                totals = [startup[i] + sum(row[i + 1] for row in phase["frames"]) for i in (0, 1)]
                self.assertEqual(phase["total_ms_fixed_tuned"], [value / 1e6 for value in totals])
                nets.append(totals[0] - totals[1])
            self.assertEqual(entry["net_ns_after_training"], nets[0])
            self.assertEqual(entry["net_ns_after_frozen"], sum(nets))

    def test_plan_probes_time_the_same_copy_and_publication_as_serving(self):
        renderer = SoftwareRasterizer(Framebuffer(39, 31), 8, 1, "tiles-plan")
        self.addCleanup(renderer.executor.shutdown)
        run = renderer.coordinate_refiner.run
        copies, writes, spans = [], [], []
        real_copy, real_write = Framebuffer.copy, np.copyto

        def copy(frame):
            copies.append(frame)
            return real_copy(frame)

        def write(dst, src, *args, **kwargs):
            writes.append(dst)
            return real_write(dst, src, *args, **kwargs)

        def observe(scope, defaults, levels, execute, digest, **options):
            def observed_draw(draw):
                def measured(settings):
                    copies.clear()
                    writes.clear()
                    result = draw(settings)
                    target, _ = result
                    self.assertIsNot(target, renderer.fb)
                    target_writes = sum(dst is target.color_buffer or dst is target.depth_buffer for dst in writes)
                    spans.append((settings == defaults, len(copies), target_writes))
                    return result

                return measured

            prepare = options.get("prepare_probe")
            if prepare is None:
                execute = observed_draw(execute)
            else:
                options["prepare_probe"] = lambda: observed_draw(prepare())
            return run(scope, defaults, levels, execute, digest, **options)

        mesh = quad(0, 0, .85, .3, .7)
        with patch.object(renderer.coordinate_refiner, "run", observe), patch.object(Framebuffer, "copy", copy), \
                patch.object(np, "copyto", write):
            renderer.draw_mesh(*mesh)
        self.assertEqual(spans, [(True, 0, 0), (False, 1, 2)])
        self.assertGreater(np.count_nonzero(renderer.fb.depth_buffer < 1), 0)
        sample = renderer.last_learning_receipt["refinement"]["sample"]
        self.assertEqual(sample["reference_hash"], fingerprint(renderer.fb))
        self.assertEqual(sample["candidate_hash"], sample["reference_hash"])
        self.assertGreater(sample["probe_setup_ns"], 0)


if __name__ == "__main__":
    unittest.main()
