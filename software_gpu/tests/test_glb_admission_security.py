"""Issue #295: real GLB2 admission and WorldForge cache regressions.

All GLB bytes below are explicitly SYNTHETIC negative/positive fixtures.
This is not an Assimp/fastgltf reproduction or a production asset receipt.
"""
from __future__ import annotations

import hashlib
import io
import json
from contextlib import redirect_stdout
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from software_gpu.integrations.aurion.offline_lod_worker import load_worldforge_glb, MAX_GLB_BYTES
from software_gpu.integrations.worldforge import review, scan, _verified_cached_review
from software_gpu.tests.test_aurion_offline_lod import synthetic_glb


def modify_glb(mutate):
    """Re-encode a genuine, SHA-bound GLB2 fixture after changing its JSON."""
    original = synthetic_glb()
    json_size = struct.unpack_from("<I", original, 12)[0]
    document = json.loads(original[20:20 + json_size])
    binary_header = 20 + json_size
    binary_size, kind = struct.unpack_from("<I4s", original, binary_header)
    assert kind == b"BIN\x00"
    binary = original[binary_header + 8: binary_header + 8 + binary_size]
    mutate(document)
    raw_json = json.dumps(document, separators=(",", ":"), allow_nan=False).encode()
    raw_json += b" " * (-len(raw_json) % 4)
    chunks = (struct.pack("<I4s", len(raw_json), b"JSON") + raw_json
              + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def encode_glb(document, binary):
    binary += b"\0" * (-len(binary) % 4)
    document["buffers"][0]["byteLength"] = len(binary)
    raw_json = json.dumps(document, separators=(",", ":"), allow_nan=False).encode()
    raw_json += b" " * (-len(raw_json) % 4)
    chunks = (struct.pack("<I4s", len(raw_json), b"JSON") + raw_json
              + struct.pack("<I4s", len(binary), b"BIN\x00") + binary)
    return struct.pack("<4sII", b"glTF", 2, 12 + len(chunks)) + chunks


def overbudget_index_glb(index_count=25_512 * 3, *, invalid_index=False,
                         nonfinite_vertex=False, sibling_indices=None, position_count=3,
                         root_references=1):
    vertices = np.resize(np.asarray([[-.2, .1, 0], [.2, .1, 0], [0, 1.6, 0]], dtype="<f4"),
                         (position_count, 3))
    if nonfinite_vertex:
        vertices[0, 0] = np.nan
    indices = np.resize(np.asarray([0, 1, 2], dtype="<u2"), index_count)
    if invalid_index:
        indices[-1] = 3
    vertex_bytes = vertices.tobytes()
    index_bytes = indices.tobytes()
    binary = vertex_bytes + index_bytes
    buffer_views = [
        {"buffer": 0, "byteOffset": 0, "byteLength": len(vertex_bytes)},
        {"buffer": 0, "byteOffset": len(vertex_bytes), "byteLength": len(index_bytes)},
    ]
    accessors = [
        {"bufferView": 0, "componentType": 5126, "count": len(vertices), "type": "VEC3"},
        {"bufferView": 1, "componentType": 5123, "count": len(indices), "type": "SCALAR"},
    ]
    primitives = [{"attributes": {"POSITION": 0}, "indices": 1}]
    if sibling_indices is not None:
        sibling = np.asarray(sibling_indices, dtype="<u2")
        sibling_bytes = sibling.tobytes()
        buffer_views.append({"buffer": 0, "byteOffset": len(binary),
                             "byteLength": len(sibling_bytes)})
        accessors.append({"bufferView": 2, "componentType": 5123,
                          "count": len(sibling), "type": "SCALAR"})
        binary += sibling_bytes
        primitives.append({"attributes": {"POSITION": 0}, "indices": 2})
    document = {
        "asset": {"version": "2.0"}, "buffers": [{"byteLength": 0}],
        "bufferViews": buffer_views, "accessors": accessors,
        "meshes": [{"primitives": primitives}],
        "nodes": [{"mesh": 0} for _ in range(root_references)],
        "scenes": [{"nodes": list(range(root_references))}], "scene": 0,
    }
    return encode_glb(document, binary)


def make_worldforge_job(root, raw, name="a"):
    job = root / (name * 64)
    job.mkdir()
    (job / "model.glb").write_bytes(raw)
    record = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
              "files": [{"path": "model.glb", "size": len(raw),
                         "sha256": hashlib.sha256(raw).hexdigest()}]}
    (job / "receipt.json").write_text(json.dumps(record), encoding="utf-8")
    return job


class GLBAdmissionSecurityTests(unittest.TestCase):
    def test_reject_invalid_declared_bin_lengths_before_decode(self):
        # Reject malformed, boolean, and oversized declared BIN lengths.
        for declared in (-1, True, 1 << 32, (1 << 64) - 1):
            with self.subTest(declared=declared), TemporaryDirectory() as tmp:
                raw = modify_glb(lambda doc: doc["buffers"][0].update(byteLength=declared))
                path = Path(tmp) / "model.glb"
                path.write_bytes(raw)
                record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
                with self.assertRaisesRegex(ValueError, "GLB_BUFFER_LENGTH_INVALID"):
                    load_worldforge_glb(path, record)

    def test_reject_untrusted_deep_json_before_recursive_decoding(self):
        # Reject deeply nested metadata before recursive scene processing.
        def nest(doc):
            nested = 0
            for _ in range(100):
                nested = [nested]
            doc["extras"] = nested
        with TemporaryDirectory() as tmp:
            raw = modify_glb(nest)
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            with self.assertRaisesRegex(ValueError, "GLB_JSON_DEPTH_LIMIT"):
                load_worldforge_glb(path, record)

    def test_reject_external_resource_reference_without_network(self):
        # External images must be rejected without attempting a network fetch.
        raw = modify_glb(lambda doc: doc.update(
            images=[{"uri": "https://example.invalid/remote.png"}]))
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            with self.assertRaisesRegex(ValueError, "GLB_EXTERNAL_URI_UNSUPPORTED"):
                load_worldforge_glb(path, record)

    def test_reject_out_of_bounds_index_and_huge_accessor_count(self):
        # ALREADY_COVERED assertions: real accessor readers must keep rejecting.
        for mutate in (
            lambda doc: doc["accessors"][0].update(count=(1 << 64) - 1),
            lambda doc: doc["bufferViews"][0].update(byteStride=(1 << 64) - 1),
            lambda doc: doc["accessors"][0].update(byteOffset=(1 << 64) - 1),
        ):
            with self.subTest(mutate=mutate), TemporaryDirectory() as tmp:
                raw = modify_glb(mutate)
                path = Path(tmp) / "model.glb"
                path.write_bytes(raw)
                record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
                with self.assertRaises(ValueError):
                    load_worldforge_glb(path, record)

    def test_reject_55_byte_bomb_header(self):
        # ALREADY_COVERED. Synthetic 55-byte invalid framing, not Assimp data.
        raw = b"glTF" + struct.pack("<II", 2, 0x7fffffff) + b"\0" * 43
        self.assertEqual(len(raw), 55)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            with self.assertRaises(ValueError):
                load_worldforge_glb(path, record)

    def test_cached_review_fails_closed_on_source_mutation(self):
        # Cached reviews must recheck source bytes against the receipt hash.
        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = root / ("a" * 64)
            job.mkdir()
            model = job / "model.glb"
            model.write_bytes(raw)
            expected = hashlib.sha256(raw).hexdigest()
            receipt = {
                "schema": "worldforge.blender-export.v1",
                "jobId": job.name,
                "files": [{"path": "model.glb", "size": len(raw), "sha256": expected}],
            }
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            out_dir = root / "reports"
            result = review(job, out_dir)
            report = json.loads((result / "report.json").read_text(encoding="utf-8"))
            self.assertEqual(report["status"], "reviewed")
            self.assertEqual(report["modelSha256"], expected)
            self.assertEqual(len(list(result.glob("*.bmp"))), 6)
            self.assertEqual(review(job, out_dir), result)
            stored_report_digest = hashlib.sha256((result / "report.json").read_bytes()).hexdigest()
            model.write_bytes(raw[:-1] + b"X")
            with self.assertRaisesRegex(ValueError, "SOURCE_SHA256_MISMATCH"):
                review(job, out_dir)
            self.assertEqual(hashlib.sha256((result / "report.json").read_bytes()).hexdigest(),
                             stored_report_digest)

    def test_untouched_positive_glb2_mesh_is_identical(self):
        # ALREADY_COVERED: real arrays and SHA for the accepted one-mesh subset.
        with TemporaryDirectory() as tmp:
            raw = synthetic_glb()
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            vertices, faces, digest = load_worldforge_glb(path, record)
            self.assertEqual(digest, record["sha256"])
            self.assertEqual((vertices.shape, faces.shape), ((3, 3), (1, 3)))
            np.testing.assert_array_equal(faces.reshape(-1), [0, 1, 2])

    def test_exact_triangle_accessor_budget_is_still_accepted(self):
        with TemporaryDirectory() as tmp:
            raw = overbudget_index_glb(index_count=25_000 * 3)
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            vertices, faces, _ = load_worldforge_glb(path, record)
            self.assertEqual(vertices.shape, (3, 3))
            self.assertEqual(faces.shape, (25_000, 3))

    def test_exact_vertex_budget_is_accepted_and_overbudget_requires_review(self):
        with TemporaryDirectory() as tmp:
            raw = overbudget_index_glb(index_count=3, position_count=25_000)
            path = Path(tmp) / "exact.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            vertices, faces, _ = load_worldforge_glb(path, record)
            self.assertEqual(vertices.shape, (25_000, 3))
            self.assertEqual(faces.shape, (1, 3))

        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = make_worldforge_job(root, overbudget_index_glb(
                index_count=3, position_count=25_001))
            result = review(job, root / "reports")
            report = json.loads((result / "report.json").read_text(encoding="utf-8"))
            self.assertEqual(report["status"], "manual-review")
            self.assertEqual(report["reason"], "ACCESSOR_COUNT_LIMIT")
            self.assertEqual(list(result.glob("*.bmp")), [])

    def test_cached_accessor_limit_reason_is_recomputed(self):
        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = make_worldforge_job(root, raw)
            result = review(job, root / "reports")
            report_path = result / "report.json"
            report = json.loads(report_path.read_text(encoding="utf-8"))
            report["status"] = "manual-review"
            report["reason"] = "ACCESSOR_COUNT_LIMIT"
            report_path.write_text(json.dumps(report), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "WORLD_FORGE_CACHE_INVALID"):
                review(job, root / "reports")

    def test_valid_overbudget_accessor_is_manual_review_and_cache_replays(self):
        raw = overbudget_index_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            jobs = root / "jobs"
            jobs.mkdir()
            job = make_worldforge_job(jobs, raw)
            output = root / "reports"
            first = io.StringIO()
            with redirect_stdout(first):
                scan(jobs, output, limit=1)
            result = Path(first.getvalue().strip())
            report_path = result / "report.json"
            report = json.loads(report_path.read_text(encoding="utf-8"))
            self.assertEqual(report["status"], "manual-review")
            self.assertEqual(report["reason"], "ACCESSOR_COUNT_LIMIT")
            self.assertEqual(list(result.glob("*.bmp")), [])
            self.assertEqual(review(job, output), result)
            replay = io.StringIO()
            with redirect_stdout(replay):
                scan(jobs, output, limit=1)
            self.assertEqual(replay.getvalue(), "")

    def test_overbudget_accessor_rejects_bad_counts_bounds_and_payloads(self):
        malformed_counts = (
            lambda doc: doc["accessors"][1].update(count=True),
            lambda doc: doc["accessors"][1].update(count=75_003.0),
            lambda doc: doc["accessors"][1].update(count=0),
            lambda doc: doc["accessors"][1].update(count=-1),
            lambda doc: doc["accessors"][1].pop("count"),
        )
        for index, mutate in enumerate(malformed_counts):
            with self.subTest(case=f"count-{index}"), TemporaryDirectory() as tmp:
                raw = modify_glb(mutate)
                root = Path(tmp)
                job = make_worldforge_job(root, raw)
                with self.assertRaisesRegex(ValueError, "ACCESSOR_COUNT_INVALID"):
                    review(job, root / "reports")
                self.assertEqual(list((root / "reports").rglob("report.json")), [])

        bad_inputs = (
            (modify_glb(lambda doc: doc["accessors"][1].update(count=75_003)),
             "ACCESSOR_BYTES_OUT_OF_BOUNDS"),
            (overbudget_index_glb(index_count=75_001), "INDICES_INVALID"),
            (overbudget_index_glb(invalid_index=True), "INDICES_INVALID"),
            (overbudget_index_glb(nonfinite_vertex=True), "VERTICES_NONFINITE"),
            (overbudget_index_glb(index_count=3, position_count=25_001,
                                  nonfinite_vertex=True), "VERTICES_NONFINITE"),
        )
        for index, (raw, reason) in enumerate(bad_inputs):
            with self.subTest(case=f"payload-{index}"), TemporaryDirectory() as tmp:
                root = Path(tmp)
                job = make_worldforge_job(root, raw)
                with self.assertRaisesRegex(ValueError, reason):
                    review(job, root / "reports")
                self.assertEqual(list((root / "reports").rglob("report.json")), [])

    def test_overbudget_primitive_does_not_hide_invalid_sibling(self):
        raw = overbudget_index_glb(sibling_indices=[0, 1, 3])
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = make_worldforge_job(root, raw)
            with self.assertRaisesRegex(ValueError, "INDICES_INVALID"):
                review(job, root / "reports")
            self.assertEqual(list((root / "reports").rglob("report.json")), [])

    def test_repeated_mesh_references_exceed_stream_work_budget_fail_closed(self):
        raw = overbudget_index_glb(root_references=110)
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = make_worldforge_job(root, raw)
            with self.assertRaisesRegex(ValueError, "SCENE_ACCESSOR_REVIEW_WORK_LIMIT"):
                review(job, root / "reports")
            self.assertEqual(list((root / "reports").rglob("report.json")), [])

    def test_manual_review_cache_rejects_unknown_reason_and_changed_source(self):
        raw = overbudget_index_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = make_worldforge_job(root, raw)
            cached = review(job, root / "reports")
            report_path = cached / "report.json"
            report = json.loads(report_path.read_text(encoding="utf-8"))
            report["reason"] = "UNTRUSTED_REASON"
            report_path.write_text(json.dumps(report), encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "WORLD_FORGE_CACHE_INVALID"):
                review(job, root / "reports")
            report["reason"] = "ACCESSOR_COUNT_LIMIT"
            report_path.write_text(json.dumps(report), encoding="utf-8")
            model = job / "model.glb"
            model.write_bytes(raw[:-1] + bytes([raw[-1] ^ 1]))
            with self.assertRaisesRegex(ValueError, "SOURCE_SHA256_MISMATCH"):
                review(job, root / "reports")


    def test_duplicate_keys_rejected_before_model_decode(self):
        # The bytes intentionally contain two asset keys; json.loads() alone
        # would silently choose the latter and mask malformed input metadata.
        original = synthetic_glb()
        json_size = struct.unpack_from("<I", original, 12)[0]
        raw_json = original[20:20 + json_size].rstrip(b" ")
        self.assertIn(b'"asset":', raw_json)
        raw_json = raw_json.replace(b'"asset":', b'"asset":{"version":"2.0"},"asset":', 1)
        raw_json += b" " * (-len(raw_json) % 4)
        tail = original[20 + json_size:]
        raw = (struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(raw_json) + len(tail))
               + struct.pack("<I4s", len(raw_json), b"JSON") + raw_json + tail)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "model.glb"
            path.write_bytes(raw)
            record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
            with self.assertRaisesRegex(ValueError, "GLB_JSON_DUPLICATE_KEY"):
                load_worldforge_glb(path, record)

    def test_100_and_200_deep_scene_graphs_fail_before_unbounded_walk(self):
        for count in (100, 200):
            def mutate(doc):
                doc["nodes"] = [{"children": [i + 1]} for i in range(count - 1)] + [{"mesh": 0}]
                doc["scenes"][0]["nodes"] = [0]
            with self.subTest(nodes=count), TemporaryDirectory() as tmp:
                raw = modify_glb(mutate)
                path = Path(tmp) / "model.glb"
                path.write_bytes(raw)
                record = {"size": len(raw), "sha256": hashlib.sha256(raw).hexdigest()}
                with self.assertRaisesRegex(ValueError, "SCENE_GRAPH_INVALID|SCENE_COMPLEXITY_LIMIT"):
                    load_worldforge_glb(path, record)

    def test_invalid_bin_never_persists_success_or_manual_review_report(self):
        raw = modify_glb(lambda doc: doc["buffers"][0].update(byteLength=-1))
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = root / ("b" * 64)
            job.mkdir()
            (job / "model.glb").write_bytes(raw)
            receipt = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
                       "files": [{"path": "model.glb", "size": len(raw),
                                  "sha256": hashlib.sha256(raw).hexdigest()}]}
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            output = root / "reports"
            with self.assertRaisesRegex(ValueError, "GLB_BUFFER_LENGTH_INVALID"):
                review(job, output)
            self.assertEqual(list(output.rglob("report.json")), [])

    def test_cached_report_image_tamper_is_not_trusted(self):
        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = root / ("c" * 64)
            job.mkdir()
            (job / "model.glb").write_bytes(raw)
            receipt = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
                       "files": [{"path": "model.glb", "size": len(raw),
                                  "sha256": hashlib.sha256(raw).hexdigest()}]}
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            result = review(job, root / "reports")
            image = result / "front-lod0.bmp"
            image.write_bytes(b"tampered")
            with self.assertRaisesRegex(ValueError, "WORLD_FORGE_CACHE_INVALID"):
                review(job, root / "reports")


    def test_incremental_scan_rechecks_cached_source_integrity(self):
        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            jobs = root / "jobs"
            jobs.mkdir()
            job = jobs / ("d" * 64)
            job.mkdir()
            model = job / "model.glb"
            model.write_bytes(raw)
            receipt = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
                       "files": [{"path": "model.glb", "size": len(raw),
                                  "sha256": hashlib.sha256(raw).hexdigest()}]}
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            output = root / "reports"
            review(job, output)
            scan(jobs, output, limit=1)
            model.write_bytes(raw[:-1] + b"X")
            with self.assertRaisesRegex(ValueError, "SOURCE_SHA256_MISMATCH"):
                scan(jobs, output, limit=1)


    def test_sparse_oversized_cached_bmp_rejected_before_read_bytes(self):
        # Use real SHA-pinned GLB/WorldForge output. Instrument Path.read_bytes
        # strictly inside this test to catch unbounded transient BMP allocation.
        # This does NOT replace domain geometry, runtime, or persistence.
        from unittest.mock import patch

        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = root / ("e" * 64)
            job.mkdir()
            (job / "model.glb").write_bytes(raw)
            receipt = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
                       "files": [{"path": "model.glb", "size": len(raw),
                                  "sha256": hashlib.sha256(raw).hexdigest()}]}
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            output = root / "reports"
            cached = review(job, output)
            image = cached / "front-lod0.bmp"
            with image.open("r+b") as stream:
                stream.truncate(8 << 20)  # sparse negative input, not a real asset
            original_read_bytes = Path.read_bytes
            def observe_bounded_access(path):
                # Keep real receipt/model IO; only guard unbounded cached BMP
                # reads. All geometry/receipt inputs remain genuine bytes.
                if path.suffix.lower() == ".bmp":
                    raise AssertionError("CACHE_UNBOUNDED_BMP_READ")
                return original_read_bytes(path)
            with patch.object(Path, "read_bytes", observe_bounded_access):
                with self.assertRaisesRegex(ValueError, "WORLD_FORGE_CACHE_INVALID"):
                    review(job, output)


    def test_cached_review_rejects_overbudget_source_before_hashing(self):
        # Real file, sparse tail, calculated SHA. A preexisting report must
        # never bypass the same 8 MiB admission cap as a fresh GLB import.
        raw = synthetic_glb()
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            job = root / ("f" * 64)
            job.mkdir()
            model_path = job / "model.glb"
            model_path.write_bytes(raw)
            receipt = {"schema": "worldforge.blender-export.v1", "jobId": job.name,
                       "files": [{"path": "model.glb", "size": len(raw),
                                  "sha256": hashlib.sha256(raw).hexdigest()}]}
            (job / "receipt.json").write_text(json.dumps(receipt), encoding="utf-8")
            cached = review(job, root / "reports")
            with model_path.open("r+b") as source:
                source.truncate(MAX_GLB_BYTES + 1)
            digest = hashlib.sha256()
            with model_path.open("rb") as source:
                for chunk in iter(lambda: source.read(64 * 1024), b""):
                    digest.update(chunk)
            oversized_record = {"size": MAX_GLB_BYTES + 1, "sha256": digest.hexdigest()}
            receipt_sha = hashlib.sha256((job / "receipt.json").read_bytes()).hexdigest()
            with self.assertRaisesRegex(ValueError, "GLB_REVIEW_SIZE_LIMIT"):
                _verified_cached_review(cached, job, receipt_sha, oversized_record)


if __name__ == "__main__":
    unittest.main()
