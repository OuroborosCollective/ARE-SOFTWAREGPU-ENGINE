"""Portable regression tests for health.py (review of PR #398, 2026-12-14)."""
import importlib.util
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
HEALTH = HERE.parent / "health.py"
DAY = 86400


def load():
    spec = importlib.util.spec_from_file_location("are_health", HEALTH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Health(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="are-health-test-"))
        self.h = load()
        self.h.DB, self.h.STATUS = self.tmp / "learning.sqlite3", self.tmp / "health.json"
        self.h.INBOX_ARCHIVE = self.h.RESULTS = self.tmp
        self.h.run_tests = lambda: subprocess.CompletedProcess([], 0, "", "Ran 8 tests\n\nOK\n")
        with sqlite3.connect(self.h.DB) as conn:
            conn.execute("CREATE TABLE samples (id INTEGER PRIMARY KEY)")
            conn.execute("INSERT INTO samples (id) VALUES (12993)")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def report(self):
        return json.loads(self.h.STATUS.read_text())

    def test_an_acknowledgement_only_write_does_not_look_like_a_new_measurement(self):
        self.h.main()
        status = self.report()
        status["sample_watermark_seen_at"] = time.time() - 5 * DAY  # the last new sample arrived five days ago
        self.h.STATUS.write_text(json.dumps(status))
        os.utime(self.h.DB)  # an export acknowledgement just wrote to the database file
        self.h.main()
        self.assertGreaterEqual(self.report()["days_since_last_measurement"], 4.9)
        self.assertTrue(self.report()["stale"])

    def test_a_new_sample_resets_the_measurement_age(self):
        self.h.main()
        status = self.report()
        status["sample_watermark_seen_at"] = time.time() - 5 * DAY
        self.h.STATUS.write_text(json.dumps(status))
        with sqlite3.connect(self.h.DB) as conn:
            conn.execute("INSERT INTO samples (id) VALUES (12994)")
        self.h.main()
        self.assertLess(self.report()["days_since_last_measurement"], 0.1)
        self.assertEqual(12994, self.report()["sample_watermark"])

    def test_an_all_skipped_runtime_suite_is_not_healthy(self):
        self.h.run_tests = lambda: subprocess.CompletedProcess([], 0, "", "Ran 8 tests\n\nOK (skipped=8)\n")
        self.assertEqual(1, self.h.main())
        self.assertFalse(self.report()["tests_ok"])

    def test_the_health_run_requires_the_deployment_instead_of_skipping(self):
        env = {**os.environ, "ARE_REQUIRE_DEPLOYMENT": "1", "ARE_LEARNING_DB": str(self.tmp / "missing.sqlite3")}
        out = subprocess.run([sys.executable, "-m", "unittest", "test_learning_pipeline"], cwd=HERE, env=env,
                             capture_output=True, text=True, timeout=120)
        self.assertNotEqual(0, out.returncode, out.stderr[-400:])


if __name__ == "__main__":
    unittest.main()
