"""Opt-in launch of the existing ARE CPU Vulkan ICD; no NVIDIA impersonation."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys


DEVICE_NAME = "ARE SoftwareGPU (experimental headless CPU)"


def validate_bundle(directory):
    """Accept only the manifest layout produced by our trusted local ICD build."""
    root = Path(directory).resolve(strict=True)
    manifest, library = root / "are.json", root / "libare_weighted.so"
    if (not manifest.is_file() or manifest.is_symlink() or
            not library.is_file() or library.is_symlink()):
        raise ValueError("ARE_VIRTUAL_GPU_BUNDLE_MISSING")
    if manifest.stat().st_size > 16384:
        raise ValueError("ARE_VIRTUAL_GPU_MANIFEST_SIZE")
    data = json.loads(manifest.read_text(encoding="utf-8"))
    if data != {"file_format_version": "1.0.0", "ICD": {
            "library_path": str(library), "api_version": "1.0.0"}}:
        raise ValueError("ARE_VIRTUAL_GPU_MANIFEST_MISMATCH")
    return manifest, library


def verify_identity(summary, loader_log, library):
    """Require one actual CPU physical device and the exact selected ICD path."""
    if re.findall(r"(?m)^\s*GPU([0-9]+):\s*$", summary) != ["0"]:
        raise ValueError("ARE_VIRTUAL_GPU_DEVICE_COUNT")
    expected = {"apiVersion": "1.0.0", "vendorID": "0x0000",
                "deviceID": "0x0000", "deviceType": "PHYSICAL_DEVICE_TYPE_CPU",
                "deviceName": DEVICE_NAME}
    for key, value in expected.items():
        if re.findall(r"(?m)^\s*" + key + r"\s*=\s*([^\r\n]+)$", summary) != [value]:
            raise ValueError("ARE_VIRTUAL_GPU_IDENTITY:" + key)
    selected = f'Using "{DEVICE_NAME}" with driver: "{library}"'
    if not any(line.strip().endswith(selected) for line in loader_log.splitlines()):
        raise ValueError("ARE_VIRTUAL_GPU_LOADER_BINDING")
    return {"device_name": DEVICE_NAME, "device_type": "CPU", "api_version": "1.0.0",
            "vendor_id": "0x0000", "device_id": "0x0000", "nvidia_hardware": False}


def child_environment(manifest, *, base=None, learning_db=None, apply_only=False, receipts=None):
    env = dict(os.environ if base is None else base)
    for key in ("VK_ADD_DRIVER_FILES", "VK_LOADER_DRIVERS_SELECT", "VK_LOADER_DRIVERS_DISABLE",
                "ARE_REFINEMENT_MODE", "ARE_VK_RECEIPTS"):
        env.pop(key, None)
    env.update(VK_DRIVER_FILES=str(manifest), VK_ICD_FILENAMES=str(manifest),
               ARE_LEARNING_DB="off")
    if apply_only and learning_db is None:
        raise ValueError("ARE_VIRTUAL_GPU_APPLY_REQUIRES_DB")
    if learning_db is not None:
        db = Path(learning_db).expanduser().resolve()
        if apply_only and not db.is_file():
            raise ValueError("ARE_VIRTUAL_GPU_APPLY_REQUIRES_EXISTING_DB")
        env["ARE_LEARNING_DB"] = str(db)
        if apply_only:
            env["ARE_REFINEMENT_MODE"] = "apply"
    if receipts is not None:
        target = Path(receipts).expanduser().resolve()
        if target.exists() or (learning_db is not None and target == db):
            raise ValueError("ARE_VIRTUAL_GPU_RECEIPTS_MUST_BE_NEW")
        env["ARE_VK_RECEIPTS"] = str(target)
    root = Path(__file__).resolve().parents[2]
    env["PYTHONPATH"] = os.pathsep.join([str(root), *[p for p in sys.path if p]])
    if sys.prefix == sys.base_prefix:
        env.setdefault("PYTHONHOME", sys.base_prefix)
    return env


def _digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def preflight(manifest, library):
    """Run the system Vulkan loader for real; never initialize learning here."""
    env = child_environment(manifest)
    env["VK_LOADER_DEBUG"] = "all"
    before = (_digest(manifest), _digest(library))
    result = subprocess.run(["vulkaninfo", "--summary"], env=env, capture_output=True,
                            text=True, timeout=60, check=True)
    identity = verify_identity(result.stdout, result.stderr, library)
    if before != (_digest(manifest), _digest(library)):
        raise ValueError("ARE_VIRTUAL_GPU_BUNDLE_CHANGED")
    return {**identity, "manifest_sha256": before[0], "icd_sha256": before[1],
            "loader_observed": True, "render_verified_by_preflight": False}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bundle", type=Path, required=True)
    parser.add_argument("--learning-db", type=Path)
    parser.add_argument("--apply-only", action="store_true")
    parser.add_argument("--receipts", type=Path)
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args(argv)
    if sys.platform != "linux":
        parser.error("The existing weighted Vulkan ICD supports Linux only")
    manifest, library = validate_bundle(args.bundle)
    env = child_environment(manifest, learning_db=args.learning_db,
                            apply_only=args.apply_only, receipts=args.receipts)
    if args.learning_db is not None and args.learning_db.expanduser().is_file():
        from software_gpu.learning import LocalLearner
        LocalLearner(args.learning_db.expanduser(), create=False, apply_only=True)
    identity = preflight(manifest, library)
    command = args.command
    if command[:1] == ["--"]:
        command = command[1:]
    identity["requested_learning_mode"] = ("off" if args.learning_db is None else
                                           "apply-only" if args.apply_only else "train")
    print(json.dumps(identity, sort_keys=True), file=sys.stderr if command else sys.stdout, flush=True)
    if not command:
        return 0
    # Match subprocess.run's default restore_signals behavior before replacing
    # the launcher, so the caller observes the application's actual wait status.
    for name in ("SIGPIPE", "SIGXFZ", "SIGXFSZ"):
        sig = getattr(signal, name, None)
        if sig is not None:
            signal.signal(sig, signal.SIG_DFL)
    os.execvpe(command[0], command, env)


if __name__ == "__main__":
    raise SystemExit(main())
