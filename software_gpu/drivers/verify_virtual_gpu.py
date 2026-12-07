"""Exercise the explicit launcher against a real, previously verified local ICD."""
import argparse
import hashlib
import json
import os
import signal
from pathlib import Path
import subprocess
import sys

from software_gpu.drivers.virtual_gpu import DEVICE_NAME
from software_gpu.learning import LocalLearner


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def require(condition, label):
    if not condition:
        raise RuntimeError("ARE_VIRTUAL_GPU_VERIFY:" + label)


def verify(baseline, output):
    baseline, output = baseline.resolve(strict=True), output.resolve()
    root = Path(__file__).resolve().parents[2]
    revision = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    original = json.loads((baseline / "receipt.json").read_text())
    bundle, probe = baseline / "icd", baseline / "vulkan-draw-probe"
    library, manifest = bundle / "libare_weighted.so", bundle / "are.json"
    require(original["revision"] == revision, "baseline-revision")
    require(original["driver_sha256"] == digest(library) and
            original["manifest_sha256"] == digest(manifest) and
            original["probe_sha256"] == digest(probe), "baseline-binaries")
    require(original["rgba_sha256"] == digest(baseline / "frame-0.rgba") and
            original["depth_sha256"] == digest(baseline / "frame-0.depth"), "baseline-attachments")
    output.mkdir(parents=True, exist_ok=False)
    db = output / "weights.sqlite3"
    inherited = output / "must-not-create.sqlite3"
    env = dict(os.environ, VK_DRIVER_FILES=str(output / "missing.json"),
               VK_ICD_FILENAMES=str(output / "missing.json"), ARE_LEARNING_DB=str(inherited),
               ARE_REFINEMENT_MODE="apply", ARE_VK_RECEIPTS=str(output / "must-not-write.jsonl"),
               OPENBLAS_NUM_THREADS="1")
    launches = []

    def launch(label, options, *, mode, shader_dir=bundle, success=True):
        target = output / label
        receipt_path = target.with_suffix(".jsonl")
        command = [sys.executable, "-m", "software_gpu.drivers.virtual_gpu", "--bundle", str(bundle),
                   "--receipts", str(receipt_path), *options, "--", str(probe), str(shader_dir), str(target)]
        result = subprocess.run(command, cwd=root, env=env, capture_output=True, timeout=120)
        target.with_suffix(".stdout").write_bytes(result.stdout)
        target.with_suffix(".stderr").write_bytes(result.stderr)
        require((result.returncode == 0) == success, label + ":exit")
        identities = []
        for line in result.stderr.splitlines():
            try:
                item = json.loads(line)
            except (ValueError, UnicodeError):
                continue
            if isinstance(item, dict) and "requested_learning_mode" in item:
                identities.append(item)
        require(len(identities) == 1, label + ":preflight-receipt")
        identity = identities[0]
        require(identity["device_name"] == DEVICE_NAME and identity["device_type"] == "CPU" and
                identity["loader_observed"] is True and identity["nvidia_hardware"] is False and
                identity["render_verified_by_preflight"] is False and
                identity["requested_learning_mode"] == mode and
                identity["icd_sha256"] == original["driver_sha256"] and
                identity["manifest_sha256"] == original["manifest_sha256"], label + ":identity")
        if not success:
            require(b"vkCreateShaderModule" in result.stderr and not receipt_path.exists() and
                    not target.with_suffix(".rgba").exists() and not target.with_suffix(".depth").exists(),
                    label + ":unsupported-shader")
            launches.append({"label": label, "exit": result.returncode, "identity": identity})
            return None
        row, = [json.loads(line) for line in receipt_path.read_text().splitlines()]
        draw = row["native_submission"]
        require(row["event"] == "vkQueueSubmit/graphics" and
                row["driver_sha256"] == original["driver_sha256"] and
                draw["renderer"] == "real native ARE CPU C++17" and
                draw["shaded_samples"] == original["visible_pixels"] and
                draw["rgba_sha256"] == digest(target.with_suffix(".rgba")) == original["rgba_sha256"] and
                draw["depth_sha256"] == digest(target.with_suffix(".depth")) == original["depth_sha256"],
                label + ":native-frame")
        launches.append({"label": label, "exit": result.returncode, "identity": identity,
                         "native_submission": draw})
        return draw

    fixed = launch("fixed", [], mode="off")
    require(fixed["learning"] is None and fixed["native_cpp_calls"] == 32 and not db.exists(), "fixed")
    require(not inherited.exists() and not (output / "must-not-write.jsonl").exists(), "inherited-env")
    for i in range(4):
        draw = launch(f"train-{i}", ["--learning-db", str(db)], mode="train")
        require(draw["learning"]["outcome"] == "matched" and draw["learning"]["served"] == "reference",
                "training-parity")
    learner = LocalLearner(db, create=False, apply_only=True)
    model, = learner.status()
    require(model["scope"]["stage"] == "vulkan-queue-cpp17" and model["runs"] == model["pairs"] == 4 and
            not model["blocked"] and model["scope"]["native_binary_sha256"] == original["driver_sha256"], "trained-model")
    samples = learner.samples()
    require(len(samples) == 4 and all(s["outcome"] == "matched" and
            s["reference_hash"] == s["candidate_hash"] and s["reference_hash"] for s in samples), "training-samples")
    before = digest(db)
    applied = launch("apply", ["--learning-db", str(db), "--apply-only"], mode="apply-only")
    expected = model["preferred"]
    require(applied["learning"]["served"] == expected and
            applied["learning"]["outcome"] == ("applied" if expected == "candidate" else "fixed") and
            "sample_id" not in applied["learning"] and
            applied["native_cpp_calls"] == (1 if expected == "candidate" else 32), "apply-policy")
    require(before == digest(db) and learner.status() == [model] and learner.samples() == samples,
            "apply-readonly")
    failed_db = output / "unsupported.sqlite3"
    launch("unsupported", ["--learning-db", str(failed_db)], mode="train",
           shader_dir=baseline / "unsupported", success=False)
    require(not failed_db.exists(), "failed-training-isolation")
    require(not inherited.exists() and not (output / "must-not-write.jsonl").exists(), "inherited-env-final")
    # Real loader preflight followed by real OS process termination. No fixture
    # replaces the Vulkan loader in this integration test.
    process_statuses = []
    for expected_status in (0, 23, 143, -signal.SIGTERM, -signal.SIGKILL, -signal.SIGSEGV):
        if expected_status < 0:
            program = ("import os, resource; "
                       "resource.setrlimit(resource.RLIMIT_CORE, (0, 0)); "
                       f"os.kill(os.getpid(), {-expected_status})")
        else:
            program = f"raise SystemExit({expected_status})"
        command = [sys.executable, "-m", "software_gpu.drivers.virtual_gpu", "--bundle", str(bundle),
                   "--", sys.executable, "-c", program]
        result = subprocess.run(command, cwd=root, env=env, capture_output=True, timeout=120)
        label = f"process-status-{expected_status}"
        (output / (label + ".stdout")).write_bytes(result.stdout)
        (output / (label + ".stderr")).write_bytes(result.stderr)
        require(result.returncode == expected_status, label + ":exit")
        identity = json.loads(result.stderr.splitlines()[0])
        require(identity["loader_observed"] is True and identity["device_name"] == DEVICE_NAME and
                identity["icd_sha256"] == original["driver_sha256"] and
                identity["manifest_sha256"] == original["manifest_sha256"] and
                identity["requested_learning_mode"] == "off", label + ":identity")
        process_statuses.append({"expected": int(expected_status), "observed": result.returncode})
    require(not inherited.exists() and not (output / "must-not-write.jsonl").exists(), "status-env")
    evidence = {"schema": "are.virtual-gpu-launcher.v1", "revision": revision,
                "baseline_receipt_sha256": digest(baseline / "receipt.json"),
                "launcher_sha256": digest(Path(__file__).with_name("virtual_gpu.py")),
                "verifier_sha256": digest(Path(__file__)), "launches": launches,
                "paired_measurements": model["pairs"], "apply_preferred": expected,
                "process_statuses": process_statuses,
                "apply_db_before_sha256": before, "apply_db_after_sha256": digest(db),
                "files": {p.name: digest(p) for p in sorted(output.iterdir()) if p.is_file()},
                "physical_nvidia_verified": False, "vulkan_conformance_verified": False}
    evidence["receipt_sha256"] = hashlib.sha256(json.dumps(evidence, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    (output / "receipt.json").write_text(json.dumps(evidence, indent=2, sort_keys=True) + "\n")
    return evidence


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    print(json.dumps(verify(args.baseline, args.output), indent=2))
