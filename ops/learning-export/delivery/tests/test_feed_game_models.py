"""Regression tests for feed_game_models.py (owner choice 2026-12-13: our game models are the SoftwareGPU's authoring jobs).

The feeder hands at most a daily number of not yet submitted .fbx/.glb game models to the real World Forge Blender queue
(`worldforge-blender submit`), never the same file twice, never a link or a file outside the art root, never an
oversized source. The tests replace the submit command; they never touch the real queue.
"""
import importlib.util
import json
import os
import shutil
import struct
import subprocess
import tempfile
import unittest
from pathlib import Path

FEEDER = Path(__file__).resolve().parents[1] / "feed_game_models.py"


def load():
    spec = importlib.util.spec_from_file_location("are_feeder", FEEDER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class FeedGameModels(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="are-feed-test-"))
        self.art = self.tmp / "PrivateArt"
        for name in ("A/one.fbx", "A/two.glb", "B/three.FBX", "B/notes.txt", "C/four.fbx", "C/five.glb"):
            path = self.art / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(name.encode() * 10)
        self.feeder = load()
        self.feeder.ART_ROOTS = (self.art,)
        self.feeder.STATE = self.tmp / "fed.json"
        self.submitted = []
        self.feeder.submit = lambda path: self.submitted.append(path.name) or ("f" * 63 + str(len(self.submitted)))
        self.feeder.prepare = lambda path, workdir: (path, 5000)
        self.feeder.review_limits = lambda glb: None

    def test_a_model_over_the_review_triangle_limit_is_never_submitted(self):
        # 2026-12-08: a 25,512-triangle export made the review fail every minute (ACCESSOR_COUNT_LIMIT).
        self.feeder.prepare = lambda path, workdir: (path, 25001 if path.name == "two.glb" else 5000)
        report = self.feeder.run(limit=50)
        self.assertNotIn("two.glb", self.submitted)
        self.assertEqual(4, len(self.submitted))
        self.assertIn("two.glb", " ".join(s["path"] for s in report["skipped"]))
        self.feeder.run(limit=50)
        self.assertNotIn("two.glb", self.submitted, "A too large model is remembered and not counted again")

    def test_it_submits_at_most_the_daily_number_of_models(self):
        self.feeder.run(limit=3)
        self.assertEqual(3, len(self.submitted))
        self.assertTrue(all(name.lower().endswith((".fbx", ".glb")) for name in self.submitted))

    def test_the_same_model_is_never_submitted_twice(self):
        self.feeder.run(limit=3)
        self.feeder.run(limit=3)
        self.feeder.run(limit=3)
        self.assertEqual(5, len(self.submitted), "Five models, each once")
        self.assertEqual(len(set(self.submitted)), len(self.submitted))
        state = json.loads(self.feeder.STATE.read_text())
        self.assertEqual(5, len(state["submitted"]))

    def test_links_files_outside_the_root_and_oversized_sources_are_skipped(self):
        outside = self.tmp / "outside.fbx"
        outside.write_bytes(b"secret")
        os.symlink(outside, self.art / "A" / "link.fbx")
        big = self.art / "C" / "huge.glb"
        big.write_bytes(b"0" * 64)
        self.feeder.MAX_BYTES = 63
        self.feeder.run(limit=50)
        self.assertNotIn("link.fbx", self.submitted)
        self.assertNotIn("huge.glb", self.submitted)
        self.assertNotIn("outside.fbx", self.submitted)

    def test_the_queue_gets_the_self_contained_glb_not_the_unity_source(self):
        # 2026-12-13: the Blender queue refused Unity FBX files whose textures lie beside them ("Missing embedded image").
        sent = []
        self.feeder.prepare = lambda path, workdir: (Path(workdir) / (path.stem + ".glb"), 5000)
        self.feeder.submit = lambda path: sent.append(path) or "d" * 64
        self.feeder.run(limit=2)
        self.assertTrue(sent and all(p.suffix == ".glb" for p in sent), sent)

    def test_a_job_the_blender_queue_failed_is_retried_twice_then_quarantined(self):
        # 2026-12-13: two jobs failed in the queue but stayed "submitted" forever, so nothing was ever learned from them.
        failed = self.tmp / "failed"
        self.feeder.FAILED_JOBS = failed
        self.feeder.run(limit=1)
        for attempt in range(3):
            state = json.loads(self.feeder.STATE.read_text())
            job = next(v["job"] for v in state["submitted"].values() if v["path"].endswith("one.fbx"))
            (failed / job).mkdir(parents=True, exist_ok=True)
            self.feeder.submit = lambda path, n=attempt: ("a" * 62 + f"{n:02d}") if path.name == "one.fbx" else "b" * 64
            report = self.feeder.run(limit=1)
            if attempt < 2:
                self.assertEqual("one.fbx", Path(report["submitted"][0]).name, f"retry {attempt + 1}")
        state = json.loads(self.feeder.STATE.read_text())
        self.assertIn("one.fbx", " ".join(v["path"] for v in state["quarantined"].values()))
        self.assertNotIn("one.fbx", " ".join(v["path"] for v in state["submitted"].values()))

    def test_a_glb_over_the_reviews_vertex_or_byte_limit_is_never_submitted(self):
        # 2026-12-13: Chorkapelle had 23,9k triangles but more than 25,000 vertices per accessor (ACCESSOR_COUNT_LIMIT).
        import struct
        def glb(vertices, indices, padding=0, **extra):
            primitive = {"attributes": {"POSITION": 0}, "indices": 1, **extra.pop("primitive", {})}
            doc = json.dumps({"accessors": [{"type": "VEC3", "count": vertices}, {"type": "SCALAR", "count": indices}],
                              "meshes": [{"primitives": [primitive]}], **extra}).encode()
            doc += b" " * (-len(doc) % 4)
            body = struct.pack("<II", len(doc), 0x4E4F534A) + doc + b"\0" * padding
            path = self.tmp / f"m{vertices}-{indices}-{padding}-{len(doc)}.glb"
            path.write_bytes(struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body)
            return path
        real = load()
        limits = real.review_limits
        self.assertIsNone(limits(glb(24000, 72000)))
        self.assertIn("VERTICES", limits(glb(24001, 300)))
        self.assertIn("INDICES", limits(glb(300, 72001)))
        # 2026-12-13: the rigged Dochtpilger came back "manual-review STATIC_GEOMETRY_REVIEW_REQUIRED" without samples.
        self.assertIn("STATIC", limits(glb(300, 300, skins=[{"joints": [0]}])))
        self.assertIn("STATIC", limits(glb(300, 300, animations=[{"channels": []}])))
        self.assertIn("STATIC", limits(glb(300, 300, extensionsRequired=["KHR_draco_mesh_compression"])))
        self.assertIn("STATIC", limits(glb(300, 300, primitive={"targets": [{"POSITION": 0}]})))
        real.MAX_GLB_BYTES = 4096
        self.assertIn("BYTES", limits(glb(300, 300, padding=5000)))

    def test_a_model_that_fails_preparation_three_times_is_quarantined(self):
        # Review of PR #398: a model whose Blender export always fails was retried forever, costing a Blender run
        # (up to 15 min) every day.
        calls = []

        def broken(path, workdir):
            calls.append(path.name)
            if path.name == "one.fbx":
                raise RuntimeError("GLB_EXPORT_FAILED")
            return path, 5000
        self.feeder.prepare = broken
        for _ in range(4):
            self.feeder.run(limit=50)
        self.assertEqual(3, calls.count("one.fbx"), "First try plus two retries, then never again")
        state = json.loads(self.feeder.STATE.read_text())
        self.assertIn("one.fbx", " ".join(v["path"] for v in state["quarantined"].values()))

    def test_a_crash_while_saving_never_destroys_the_previous_state(self):
        # Review of PR #398: the state was rewritten in place, so a crash mid-write could truncate it.
        self.feeder.run(limit=1)
        before = self.feeder.STATE.read_text()
        real_replace = os.replace

        def crash(src, dst):
            raise OSError("DISK_FULL")
        os.replace = crash
        try:
            with self.assertRaises(OSError):
                self.feeder.run(limit=1)
        finally:
            os.replace = real_replace
        self.assertEqual(before, self.feeder.STATE.read_text())
        self.assertEqual([self.feeder.STATE.name], [p.name for p in self.feeder.STATE.parent.iterdir()
                                                    if p.name.startswith(self.feeder.STATE.name)], "No temp file left")

    def test_a_failing_submission_is_retried_next_time_and_does_not_stop_the_others(self):
        calls = []

        def flaky(path):
            calls.append(path.name)
            if path.name == "one.fbx" and calls.count("one.fbx") == 1:
                raise RuntimeError("QUEUE_BUSY")
            return "e" * 63 + str(len(calls))
        self.feeder.submit = flaky
        report = self.feeder.run(limit=10)
        self.assertEqual(1, len(report["failed"]))
        self.assertEqual(4, len(report["submitted"]))
        report = self.feeder.run(limit=10)
        self.assertEqual(["one.fbx"], [Path(p).name for p in report["submitted"]], "The failed model comes back")


    def test_numbered_variants_of_one_model_feed_at_most_three(self):
        # 2026-12-17: 72 of 83 fed models were variants of one grass tuft (Grasbueschel_01__0013 ...): the engine learned
        # the same tuft again and again. A family is a folder plus the name without its __NNNN / _NNNN number.
        for n in range(8):
            path = self.art / "D" / f"Grasbueschel_01__{n:04d}.glb"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b"tuft" * (n + 3))
        self.feeder.run(limit=50)
        tufts = [name for name in self.submitted if name.startswith("Grasbueschel_01")]
        self.assertEqual(3, len(tufts), "three variants of a family, not eight")
        self.assertEqual(5 + 3, len(self.submitted), "every other model still goes")
        self.feeder.run(limit=50)
        self.assertEqual(8, len(self.submitted), "the cap holds on later runs too")

    def test_extra_roots_feed_the_static_versions_of_rigged_figures(self):
        extra = self.tmp / "learning-extra"
        (extra / "Untote").mkdir(parents=True)
        (extra / "Untote" / "rusted_revenant.fbx").write_bytes(b"static revenant")
        self.feeder.ART_ROOTS = (self.art, extra)
        self.feeder.run(limit=50)
        self.assertIn("rusted_revenant.fbx", self.submitted)

    def test_a_too_large_model_is_fed_as_a_reduced_learning_copy(self):
        # Owner 2026-12-17 (option 1): instead of skipping, the feeder reduces an oversized model below the review limits.
        self.feeder.prepare = lambda path, workdir: (path, 31000 if path.name == "two.glb" else 5000)
        shrunk = []
        self.feeder.shrink = lambda glb, workdir, target: shrunk.append((glb.name, target)) or (glb, 20000)
        report = self.feeder.run(limit=50)
        self.assertIn("two.glb", self.submitted)
        self.assertEqual([("two.glb", 20000)], shrunk)
        state = json.loads(self.feeder.STATE.read_text())
        entry = next(e for e in state["submitted"].values() if e["path"].endswith("two.glb"))
        self.assertEqual(31000, entry["reduced_from"])
        self.assertFalse(report["skipped"])

    def test_a_copy_still_too_large_after_two_reductions_is_remembered(self):
        self.feeder.prepare = lambda path, workdir: (path, 90000 if path.name == "two.glb" else 5000)
        targets = []
        self.feeder.shrink = lambda glb, workdir, target: targets.append(target) or (glb, 40000)
        self.feeder.run(limit=50)
        self.assertNotIn("two.glb", self.submitted)
        self.assertEqual([20000, 12000], targets)
        self.feeder.run(limit=50)
        self.assertEqual([20000, 12000], targets, "a failed reduction is not tried again every day")

    def test_rest_pose_derivatives_keep_source_provenance_and_are_not_reduced_again(self):
        self.feeder.prepare = lambda path, workdir: ((path, 5000, {"static_geometry_baked": True, "bake_mode": "rest_pose"})
                                                     if path.name == "one.fbx" else (path, 5000))
        self.feeder.review_limits = lambda glb: None
        self.feeder.shrink = lambda glb, workdir, target: self.fail("a rigged model must not be reduced")
        self.feeder.run(limit=50)
        self.assertIn("one.fbx", self.submitted)
        state = json.loads(self.feeder.STATE.read_text())
        entry = next(value for value in state["submitted"].values() if value["path"].endswith("one.fbx"))
        self.assertTrue(entry["static_geometry_baked"])
        self.assertEqual("rest_pose", entry["bake_mode"])

    def test_real_blender_bakes_rigged_glb_to_static_rest_pose(self):
        blender = os.environ.get("ARE_BLENDER_BIN") or shutil.which("blender")
        if not blender:
            self.skipTest("Blender is required for the rest-pose integration regression")
        feeder = load()
        feeder.BLENDER_BIN = blender
        source = self.tmp / "rigged.glb"
        builder = self.tmp / "build_rigged_fixture.py"
        builder.write_text(r'''
import bpy, sys
from pathlib import Path
out = Path(sys.argv[sys.argv.index("--") + 1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module="io_scene_gltf2")
scene = bpy.context.scene
arm_data = bpy.data.armatures.new("FixtureRig")
armature = bpy.data.objects.new("FixtureRig", arm_data)
scene.collection.objects.link(armature)
bpy.context.view_layer.objects.active = armature
armature.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bone = arm_data.edit_bones.new("Root")
bone.head = (0, 0, 0)
bone.tail = (0, 0, 1)
bpy.ops.object.mode_set(mode="OBJECT")
scene.frame_start = 1
scene.frame_end = 2
pose_bone = armature.pose.bones["Root"]
pose_bone.rotation_mode = "XYZ"
pose_bone.rotation_euler[1] = 0.6
pose_bone.keyframe_insert(data_path="rotation_euler", frame=1)
scene.frame_set(2)
pose_bone.rotation_euler[1] = 0.0
pose_bone.keyframe_insert(data_path="rotation_euler", frame=2)
scene.frame_set(1)
mesh_data = bpy.data.meshes.new("FixtureMesh")
mesh_data.from_pydata([(0, 0, 0), (1, 0, 0), (0, 1, 0)], [], [(0, 1, 2)])
mesh = bpy.data.objects.new("FixtureMesh", mesh_data)
scene.collection.objects.link(mesh)
mesh.shape_key_add(name="Basis")
morph = mesh.shape_key_add(name="Morph")
morph.data[1].co.z += 0.25
morph.value = 0.4
morph.keyframe_insert(data_path="value", frame=1)
scene.frame_set(2)
morph.value = 0.0
morph.keyframe_insert(data_path="value", frame=2)
scene.frame_set(1)
group = mesh.vertex_groups.new(name="Root")
group.add([0, 1, 2], 1.0, "REPLACE")
modifier = mesh.modifiers.new("FixtureSkin", "ARMATURE")
modifier.object = armature
result = bpy.ops.export_scene.gltf(filepath=str(out), export_format="GLB", use_selection=False)
print("ARE_FIXTURE_EXPORT", sorted(result))
''')
        generated = subprocess.run([blender, "--background", "--python", str(builder), "--", str(source)],
                                   capture_output=True, text=True, timeout=180)
        self.assertEqual(0, generated.returncode, generated.stdout + generated.stderr)
        self.assertTrue(source.is_file(), generated.stdout + generated.stderr)
        self.assertIn("ARE_FIXTURE_EXPORT", generated.stdout)
        source_doc = self._read_glb_document(source)
        self.assertTrue(source_doc.get("skins"), "fixture must exercise an actual glTF skin")
        self.assertTrue(source_doc.get("animations"), "fixture must exercise an actual glTF animation")
        self.assertTrue(any(p.get("targets") for m in source_doc.get("meshes", []) for p in m.get("primitives", [])),
                        "fixture must exercise a morph target")

        baked, triangles, metadata = feeder.prepare(source, self.tmp)
        self.assertGreater(triangles, 0)
        self.assertTrue(metadata["static_geometry_baked"])
        self.assertEqual("rest_pose", metadata["bake_mode"])
        self.assertTrue(baked.name.endswith(".rest-pose.glb"))
        self.assertIsNone(feeder.review_limits(baked))
        doc = self._read_glb_document(baked)
        self.assertFalse(doc.get("skins"))
        self.assertFalse(doc.get("animations"))
        self.assertFalse(doc.get("extensionsRequired"))
        self.assertFalse(any(p.get("targets") for m in doc.get("meshes", []) for p in m.get("primitives", [])))

    def _read_glb_document(self, path):
        data = Path(path).read_bytes()
        self.assertEqual(0x46546C67, struct.unpack_from("<I", data, 0)[0])
        chunk_length, chunk_type = struct.unpack_from("<II", data, 12)
        self.assertEqual(0x4E4F534A, chunk_type)
        return json.loads(data[20:20 + chunk_length])

    def test_models_skipped_before_the_reduction_existed_are_tried_once_more(self):
        self.feeder.prepare = lambda path, workdir: (path, 31000 if path.name == "two.glb" else 5000)
        content = self.feeder.digest(self.art / "A" / "two.glb")
        self.feeder.STATE.write_text(json.dumps({"submitted": {}, "too_large": {content: {"path": "x/two.glb", "triangles": 31000, "reason": "TRIANGLES 31000"}}}))
        self.feeder.shrink = lambda glb, workdir, target: (glb, 20000)
        self.feeder.run(limit=50)
        self.assertIn("two.glb", self.submitted)

if __name__ == "__main__":
    unittest.main()
