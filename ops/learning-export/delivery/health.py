"""Daily health check of ARE SoftwareGPU learning (owner order 2026-12-13).

1. Runs the runtime and regression tests (tests/test_learning_pipeline.py) on a copy of the real learning database.
   A failing test fails this unit, so `systemctl --failed` shows it.
2. Warns (journal priority warning) when no measurement reached the learning database for STALE_DAYS, and names the
   likely cause: the SoftwareGPU learns only from completed authoring jobs (Ashen Forge orders -> World Forge Blender
   results -> review renders, or a re-review after an engine update).
3. Writes the result to export-receipts/health.json for the next agent or the owner.
"""
import json
import subprocess
import sys
import time
from pathlib import Path

STALE_DAYS = 3
DB = Path("/var/lib/unityarpg/.local/state/are-softwaregpu/learning-v1.sqlite3")
STATUS = Path("/var/lib/unityarpg/.local/state/are-softwaregpu/export-receipts/health.json")
INBOX_ARCHIVE = Path("/var/lib/ashen-forge-auto/archive")
RESULTS = Path("/var/lib/unityarpg/.local/share/are-arpg/worldforge-blender/results")
TESTS = Path("/opt/are-export-delivery/tests")


def newest(path):
    try:
        return max((p.stat().st_mtime for p in path.iterdir()), default=None)
    except OSError:
        return None


def days(timestamp):
    return None if timestamp is None else round((time.time() - timestamp) / 86400, 1)


def main():
    tests = subprocess.run([sys.executable, "-m", "unittest", "test_learning_pipeline"], cwd=TESTS,
                           capture_output=True, text=True, timeout=1800)
    last_sample = days(DB.stat().st_mtime)
    report = {"protocol": "are.learning-health.v1", "checked_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
              "tests_ok": tests.returncode == 0, "tests_tail": tests.stderr.strip().splitlines()[-3:],
              "days_since_last_measurement": last_sample,
              "days_since_last_forge_order": days(newest(INBOX_ARCHIVE)),
              "days_since_last_worldforge_model": days(newest(RESULTS))}
    report["stale"] = last_sample is not None and last_sample > STALE_DAYS
    STATUS.parent.mkdir(parents=True, exist_ok=True)
    STATUS.write_text(json.dumps(report, indent=1, sort_keys=True))
    if report["stale"]:
        print(f"<4>ARE learning has had no new measurement for {last_sample} days. It learns only from completed "
              f"authoring jobs: last Ashen Forge order {report['days_since_last_forge_order']} days ago, last World Forge "
              f"model {report['days_since_last_worldforge_model']} days ago.", flush=True)
    print(json.dumps(report, sort_keys=True), flush=True)
    if not report["tests_ok"]:
        print("<3>ARE learning tests failed:\n" + tests.stderr[-2000:], flush=True)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
