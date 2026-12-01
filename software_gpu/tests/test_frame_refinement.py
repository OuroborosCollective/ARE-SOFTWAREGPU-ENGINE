"""Private framebuffer probes, parameter steps and actual SQLite readback."""
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from software_gpu.benchmarks.compare_layered_frames import quad, reference_particle
from software_gpu.graphics.batch_shader import VertexColorShader
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.learned_tiles import fingerprint
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.graphics.surface_plan import BATCH_FIRST_POLICY
from software_gpu.learning import LocalLearner
from software_gpu.refinement import CoordinateRefiner, decision, neighbors, read_profiles
from software_gpu.research.layered_frame import LayeredFrameRenderer, OpaqueParticle, _fingerprint
from software_gpu.tests.test_layered_frame import CountingShader


class FrameRefinementTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "learn.db"
        setting = patch.dict(os.environ, ARE_LEARNING_DB=str(self.path))
        setting.start()
        self.addCleanup(setting.stop)
        self.learner = LocalLearner(self.path)

    def test_adjacent_steps_and_promotion_boundary(self):
        levels = {"a": (1, 2, 4), "b": (8, 16)}
        self.assertEqual(list(neighbors({"a": 2, "b": 8}, levels)),
                         [("a", {"a": 4, "b": 8}), ("a", {"a": 1, "b": 8}), ("b", {"a": 2, "b": 16})])
        def samples(ratios):
            return [dict(reference_ns=r, candidate_ns=100) for r in ratios]
        for ratios in ([300]*7, [109]*8, [300]*6+[99]*2, [100]*8):
            self.assertFalse(decision(samples(ratios)))
        self.assertTrue(decision(samples([110]*7+[90])))
        self.assertFalse(decision(samples([101]*8)))
        self.assertTrue(decision(samples([101]*24+[99]*8)))
        self.assertFalse(decision(samples([101]*23+[99]*9)))
        self.assertFalse(decision(samples([101, 100]*16)))

    def test_private_depth_mismatch_error_and_single_publication(self):
        refiner = CoordinateRefiner(self.learner)
        def run(settings):
            fb = Framebuffer(9, 7)
            if settings["a"] == 2:
                fb.depth_buffer[1, 2] = .5
            if settings["a"] == 0:
                raise ValueError("test-only candidate failure")
            return fb
        for expected in ("mismatch", "candidate-error"):
            for _ in range(34):
                result, receipt = refiner.run('{"test":"isolation"}', {"a": 1}, {"a": (0, 1, 2)},
                                              run, fingerprint)
                self.assertEqual(result.depth_buffer[1, 2], 1)
                if receipt["outcome"] == expected:
                    break
            self.assertEqual(receipt["outcome"], expected)
        state, = read_profiles(self.learner)
        self.assertEqual(state["settings"], {"a": 1})
        self.assertEqual(len(state["blocked"]), 2)
        fb = Framebuffer(2, 2)
        mesh = fb.copy()
        mesh.depth_buffer[0, 0] = 0
        self.assertNotEqual(_fingerprint((fb, fb)), _fingerprint((fb, mesh)))

    def test_concurrent_measurement_and_unavailable_database(self):
        key = '{"test":"overlap"}'
        a, b = CoordinateRefiner(self.learner), CoordinateRefiner(self.learner)
        defaults, levels = {"a": 0}, {"a": (0, 1)}
        frame = Framebuffer(3, 5)
        def first(settings):
            if settings == defaults:
                b.run(key, defaults, levels, lambda _: frame.copy(), fingerprint)
            return frame.copy()
        _, receipt = a.run(key, defaults, levels, first, fingerprint)
        self.assertEqual(receipt["outcome"], "uncommitted")
        self.assertEqual(len(read_profiles(self.learner)[0]["pairs"]), 1)
        self.path.unlink()
        actual, fail = CoordinateRefiner(self.learner).run(key, defaults, levels, lambda _: frame, fingerprint)
        self.assertIs(actual, frame)
        self.assertEqual(fail["outcome"], "store-unavailable")

    def test_cached_scene_particles_mutation_and_stateful_fallback(self):
        renderer = LayeredFrameRenderer(49, 37, 8)
        self.addCleanup(renderer.close)
        background = quad(.08, .05, .95, .6, .2)
        actor = quad(-.8, .4, .11, -.2, .8)
        with patch.dict(os.environ, ARE_LEARNING_DB="off"):
            ref = SoftwareRasterizer(Framebuffer(49, 37), 8, 1, "tiles")
        self.addCleanup(ref.executor.shutdown)
        for i in range(20):
            if i % 4 == 0:
                for v in actor[0]:
                    v.position[0] += .11
            disks = [OpaqueParticle(x, 15, 11, (51+x, 83, 91, 255), z)
                     for x, z in ((9, .8), (9, .3), (10, .3), (35, .9))]
            frame, counts = renderer.render([background, actor], particles=disks)
            self.assertIn("refinement", counts)
            self.assertEqual(counts["route"], "tiles" if i % 4 == 0 else "frame")
            ref.fb.clear()
            for draw in (background, actor):
                ref.draw_mesh(*draw)
            for p in disks:
                reference_particle(ref.fb, p)
            self.assertEqual(fingerprint(frame), fingerprint(ref.fb))
            frame.color_buffer.fill(5)
            frame.depth_buffer.fill(0)
        actual, original = CountingShader(), CountingShader()
        for _ in range(2):
            ref.fb.clear()
            ref.draw_mesh(*actor[:2], original)
            image, count = renderer.render([(*actor[:2], actual)])
            self.assertEqual(count["route"], "ordinary")
            self.assertNotIn("refinement", count)
            self.assertEqual(actual.calls, original.calls)
            self.assertEqual(fingerprint(image), fingerprint(ref.fb))

    def test_receipt_mutation_cannot_change_live_settings_or_evidence(self):
        renderer = LayeredFrameRenderer(31, 31)
        self.addCleanup(renderer.close)
        draws = [quad(0, 0, .8, .2, .5)]
        renderer.render(draws)
        _, first = renderer.render(draws)
        step = first["refinement"]
        step["settings"]["direct_copy"] = 200
        step["candidate"]["direct_copy"] = 300
        step["sample"]["candidate_hash"] = "broken"
        _, second = renderer.render(draws)
        self.assertEqual(second["refinement"]["settings"], {"direct_copy": 0})
        profile = next(p for p in read_profiles(self.learner) if p["scope"]["route"] == "frame")
        self.assertEqual(profile["pairs"][0]["candidate_hash"], profile["pairs"][0]["reference_hash"])

    def test_public_plan_preserves_depth_and_receipt_with_and_without_prepared_bins(self):
        vertices, faces, shader = quad(0, 0, .85, .3, .7)
        for budget in (0, 1 << 20):
            with patch.dict(os.environ, ARE_LEARNING_DB="off"):
                original = SoftwareRasterizer(Framebuffer(39, 31), 8, 1, "tiles")
            drawing = SoftwareRasterizer(Framebuffer(39, 31), 8, 1, "tiles-plan",
                                        preparation_cache_bytes=budget)
            self.addCleanup(original.executor.shutdown)
            self.addCleanup(drawing.executor.shutdown)
            external = drawing.fb.depth_buffer
            for _ in range(9):
                for engine in (drawing, original):
                    engine.fb.clear()
                    engine.fb.depth_buffer[::3, ::3] = 0
                    engine.draw_mesh(vertices, faces, shader)
                r = drawing.last_learning_receipt["refinement"]
                self.assertEqual("scan_min_samples" in r["settings"], not budget)
                self.assertEqual(fingerprint(drawing.fb), fingerprint(original.fb))
                self.assertIs(drawing.fb.depth_buffer, external)
                self.assertIsNotNone(drawing.last_plan_receipt)
        custom = SoftwareRasterizer(Framebuffer(31, 31), 8, 1, "tiles-plan", plan_policy=BATCH_FIRST_POLICY)
        self.addCleanup(custom.executor.shutdown)
        custom.draw_mesh(vertices, faces, VertexColorShader())
        self.assertNotIn("refinement", custom.last_learning_receipt)

    def test_successive_adjustments_use_the_last_approved_settings(self):
        source = Framebuffer(128, 128)
        scope = '{"test":"chain"}'
        defaults, levels = {"a": 0, "b": 0}, {"a": (0, 1), "b": (0, 1)}
        refiner = CoordinateRefiner(self.learner)
        def run(settings):
            result = source.copy()
            for _ in range(80 * (2-settings["a"]-settings["b"])):
                np.copyto(result.depth_buffer, source.depth_buffer)
            return result
        for _ in range(140):
            refiner.run(scope, defaults, levels, run, fingerprint)
        profile, = read_profiles(self.learner)
        approvals = [step for step in profile["history"] if step["outcome"] == "accepted"]
        self.assertEqual([(s["incumbent"], s["candidate"]) for s in approvals[:2]],
                         [(defaults, {"a": 1, "b": 0}), ({"a": 1, "b": 0}, {"a": 1, "b": 1})])
        with patch("software_gpu.refinement.MAX_PROFILES", 1):
            for other in ('{"other":1}', '{"other":2}'):
                refiner.run(other, defaults, levels, run, fingerprint)
        known = [row for row in read_profiles(self.learner) if row["scope"] == {"test": "chain"}]
        self.assertEqual(known[0]["settings"], {"a": 1, "b": 1})
        # The admitted private path now fails on a later workload. The
        # published result must come from the trusted starting configuration.
        def changed(settings):
            if settings != defaults:
                raise ValueError("controlled later input")
            return source.copy()
        result, usage = refiner.run(scope, defaults, levels, changed, fingerprint)
        self.assertEqual(fingerprint(result), fingerprint(source))
        self.assertEqual(usage["outcome"], "revoked")

    def test_apply_only_on_public_paths_creates_no_database_or_samples(self):
        from software_gpu.learning import configured_learner
        with patch.dict(os.environ, ARE_REFINEMENT_MODE="apply"):
            missing = self.path.with_name("absent.db")
            with patch.dict(os.environ, ARE_LEARNING_DB=str(missing)):
                self.assertIsNone(configured_learner())
                self.assertFalse(missing.exists())
            for backend in ("tiles", "tiles-plan"):
                drawing = SoftwareRasterizer(Framebuffer(25, 27), 8, 1, backend)
                self.addCleanup(drawing.executor.shutdown)
                drawing.draw_mesh(*quad(0, 0, .8, .2, .5))
                self.assertEqual(drawing.last_learning_receipt["outcome"], "fixed")
                self.assertGreater(np.count_nonzero(drawing.fb.depth_buffer < 1), 0)
        self.assertEqual(self.learner.samples(), [])
        self.assertEqual(read_profiles(self.learner), [])

    def test_resume_from_verified_decision_and_reject_corrupt_evidence(self):
        # A controlled CPU operation and a redundant copy loop exercise the
        # storage contract. Its measured durations are not renderer evidence.
        source = Framebuffer(128, 128)
        def run(settings):
            image = source.copy()
            if settings["copies"] == 2:
                for _ in range(80):
                    np.copyto(image.depth_buffer, source.depth_buffer)
            return image
        scope, defaults, levels = '{"test":"restart"}', {"copies": 2}, {"copies": (1, 2)}
        for _ in range(8):
            _, receipt = CoordinateRefiner(self.learner).run(scope, defaults, levels, run, fingerprint)
        self.assertEqual(receipt["outcome"], "accepted")
        approved, = read_profiles(self.learner)
        self.assertEqual(approved["settings"], {"copies": 1})
        with patch.dict(os.environ, ARE_REFINEMENT_MODE="apply"):
            freeze = CoordinateRefiner(self.learner)
            _, applied = freeze.run(scope, defaults, levels, run, fingerprint)
            self.assertEqual((applied["outcome"], applied["settings"]), ("applied", {"copies": 1}))
            def later_failure(settings):
                if settings["copies"] == 1:
                    raise ValueError("controlled failure after admission")
                return source.copy()
            recovered, fallback = freeze.run(scope, defaults, levels, later_failure, fingerprint)
            self.assertEqual(fingerprint(recovered), fingerprint(source))
            self.assertEqual(fallback["outcome"], "fallback")
            self.assertEqual(read_profiles(self.learner), [approved])
        _, resumed = CoordinateRefiner(self.learner).run(scope, defaults, levels, run, fingerprint)
        self.assertEqual(resumed["settings"], {"copies": 1})
        import sqlite3
        from contextlib import closing
        with closing(sqlite3.connect(self.path)) as db, db:
            state = json.loads(db.execute("SELECT state FROM coordinate_search_v1").fetchone()[0])
            state["approval"]["pairs"][0]["candidate_hash"] = "0"*64
            db.execute("UPDATE coordinate_search_v1 SET state=?", (json.dumps(state),))
        _, guarded = CoordinateRefiner(self.learner).run(scope, defaults, levels, run, fingerprint)
        self.assertEqual(guarded, {"outcome": "store-unavailable", "settings": defaults})


if __name__ == "__main__":
    unittest.main()
