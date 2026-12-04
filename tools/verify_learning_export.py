"""Exercise the complete capture threshold with real CPU draws in an isolated DB.

This is generated-fixture regression evidence. It never writes to the configured
authoring database, uploads training examples, or claims production-asset data.
"""
from __future__ import annotations

import argparse
from contextlib import contextmanager
import hashlib
import json
import os
from pathlib import Path
import sqlite3
import tempfile

from software_gpu.benchmarks.compare_tile_backends import FlatShader, make_fixture
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.learning import LocalLearner
from software_gpu.training.learning_export import (
    enable_capture, export_status, prepare_batch, write_batch,
)


@contextmanager
def _environment(**settings):
    previous = {key: os.environ.get(key) for key in settings}
    os.environ.update(settings)
    try:
        yield
    finally:
        for key, value in previous.items():
            if value is None:
                os.environ.pop(key, None)
            else:
                os.environ[key] = value


def verify(output):
    root = Path(__file__).resolve().parents[1]
    paths = ("software_gpu/training/learning_export.py", "software_gpu/training/export_bridge.py",
             "software_gpu/learning.py", "software_gpu/graphics/learned_tiles.py",
             "software_gpu/graphics/rasterizer.py", "tools/verify_learning_export.py")
    source_hashes = {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in paths}
    output = Path(output).resolve()
    if output.exists():
        raise ValueError("verification output already exists")
    output.mkdir(parents=True, mode=0o700)
    vertices, faces = make_fixture(1, .55)
    shader = FlatShader()
    with _environment(ARE_LEARNING_DB="off"):
        expected = Framebuffer(24, 24)
        expected.clear()
        reference = SoftwareRasterizer(expected, num_threads=1, tile_size=8)
        try:
            reference.draw_mesh(vertices, faces, shader)
            reference_bytes = (expected.color_buffer.tobytes(), expected.depth_buffer.tobytes())
            assert (expected.depth_buffer < 1).any(), "fixture must actually rasterize pixels"
        finally:
            reference.executor.shutdown(wait=True)
    with tempfile.TemporaryDirectory(prefix="are-real-export-regression-") as temporary:
        database = Path(temporary) / "fixture-only.sqlite3"
        learner = LocalLearner(database)
        enabled = enable_capture(database)
        assert enabled["total_events"] == 0
        with _environment(ARE_LEARNING_DB=str(database), ARE_REFINEMENT_MODE="learn"):
            frame = Framebuffer(24, 24)
            renderer = SoftwareRasterizer(frame, num_threads=1, tile_size=8)
            try:
                for index in range(4115):
                    frame.clear()
                    renderer.draw_mesh(vertices, faces, shader)
                    receipt = renderer.last_learning_receipt
                    assert receipt is not None and receipt.get("sample_id") == index + 1
                    assert "store_error" not in receipt
                    assert (frame.color_buffer.tobytes(), frame.depth_buffer.tobytes()) == reference_bytes
                    if index == 4113:
                        assert prepare_batch(database) is None
                before = export_status(database)
                assert before["total_events"] == 4115 and before["source_samples"] == 4096
                batch = prepare_batch(database)
                assert batch is not None and batch.record_count == 1500
                assert prepare_batch(database) == batch
                events = [json.loads(row) for row in batch.payload.splitlines()]
                assert len(events) == len({row["id"] for row in events}) == 1500
                assert [row["raw"]["source_fields"]["id"] for row in events] == list(range(1, 1501))
                assert all(row["event_kind"] == "learning_sample" for row in events)
                assert all(row["capture_kind"] == "sample_insert" for row in events)
                files = write_batch(batch, output / "generated-fixture-only", source_path=database)
                assert Path(files["jsonl_path"]).read_bytes() == batch.payload
                after = export_status(database)
                assert after["acknowledged_events"] == 0
                assert after["available_events"] == 2615 and after["unexported_events"] == 4115
                # The actual active models remain readable after export preparation.
                assert sum(row["runs"] for row in learner.status()) == 4115
            finally:
                renderer.executor.shutdown(wait=True)
        with sqlite3.connect(database) as source, sqlite3.connect(output / "generated-fixture-only.sqlite3") as copy:
            source.backup(copy)
    assert source_hashes == {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in paths}, \
        "source changed during verification"
    report = {"protocol": "are.learning-export-real-draw-regression.v1",
              "input_class": "generated_fixture_only", "production_database_touched": False,
              "external_delivery_performed": False, "measured_draws": 4115,
              "resolution": [24, 24], "all_draws_full_color_depth_equal": True,
              "color_sha256": hashlib.sha256(reference_bytes[0]).hexdigest(),
              "depth_sha256": hashlib.sha256(reference_bytes[1]).hexdigest(),
              "below_threshold_rejected_at": 4114, "source_samples_retained": 4096,
              "reserved_record_count": batch.record_count, "reserved_sha256": batch.sha256,
              "pending_retry_identical": True, "acknowledged_events": 0,
              "source_sha256": source_hashes}
    (output / "report.json").write_text(json.dumps(report, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, sort_keys=True))
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    verify(parser.parse_args().output)
