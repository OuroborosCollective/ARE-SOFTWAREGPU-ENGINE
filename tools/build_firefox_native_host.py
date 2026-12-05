#!/usr/bin/env python3
"""Explicitly build a Linux native host into a new staging directory; never install it."""
from __future__ import annotations

import argparse
import csv
import hashlib
from importlib.metadata import distribution
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import platform
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def digest(data):
    return hashlib.sha256(data).hexdigest()


def load_host(path):
    spec = importlib.util.spec_from_file_location("are_firefox_host_build", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def collect_license_sources(project_root, numpy_distribution, bundled_libraries):
    """Admit exact installed terms before making a runnable staged companion.

    The distribution's recorded files identify its license material. The bundled
    Linux libraries additionally require their wheel-license sections; absence
    is a build error, not permission to relabel them with the NumPy license.
    """
    result = {}

    def read_license(path):
        path = Path(path)
        if path.is_symlink() or not path.is_file() or not 0 < path.stat().st_size <= 2 * 1024**2:
            raise ValueError("NATIVE_HOST_LICENSE_FILE_MISSING_OR_INVALID:" + path.name)
        data = path.read_bytes()
        try:
            data.decode("utf-8")
        except UnicodeError as error:
            raise ValueError("NATIVE_HOST_LICENSE_ENCODING:" + path.name) from error
        return data

    for name in ("LICENSE.md", "NOTICE"):
        result["licenses/are/" + name] = read_license(project_root / name)
    if b"Required Notice:" not in result["licenses/are/NOTICE"]:
        raise ValueError("NATIVE_HOST_REQUIRED_NOTICE_MISSING")
    # Distribution.files filters out missing paths on current Python, which
    # would silently hide a deleted license. Read the wheel's complete RECORD.
    raw_record = numpy_distribution.read_text("RECORD")
    if not raw_record or len(raw_record) > 2 * 1024**2:
        raise ValueError("NUMPY_DISTRIBUTION_LICENSE_RECORDS_MISSING")
    records = [row[0] for row in csv.reader(raw_record.splitlines()) if row]
    if not records or len(records) > 20000 or len(records) != len(set(records)):
        raise ValueError("NUMPY_DISTRIBUTION_LICENSE_RECORDS_INVALID")
    primary = False
    included = []
    for recorded in sorted(records, key=str):
        name = str(recorded)
        path = PurePosixPath(name)
        if (path.is_absolute() or ".." in path.parts or "\\" in name
                or str(path) != name):
            # Some RECORDs contain unrelated relative script paths. They cannot
            # become license input or an output path.
            if re.match(r"(?i)^(licen[cs]es?|copying|notice)(?:[._-].*)?$", path.name):
                raise ValueError("NUMPY_LICENSE_PATH_INVALID")
            continue
        is_terms = (any(part.lower() == "licenses" for part in path.parts)
                    or re.match(r"(?i)^(licen[cs]es?|copying|notice)(?:[._-].*)?$", path.name))
        if not is_terms:
            continue
        data = read_license(numpy_distribution.locate_file(recorded))
        result["licenses/numpy/" + name] = data
        included.append(name)
        if any(part.endswith(".dist-info") for part in path.parts):
            primary = True
    if not primary:
        raise ValueError("NUMPY_DISTRIBUTION_PRIMARY_LICENSE_MISSING")
    for declared in numpy_distribution.metadata.get_all("License-File", []):
        if not any(name.endswith("/" + declared) for name in included):
            raise ValueError("NUMPY_DECLARED_LICENSE_MISSING:" + declared)
    combined = " ".join(b"\n".join(result[name] for name in sorted(result)
                                   if name.startswith("licenses/numpy/")).decode("utf-8").lower().split())
    for filename in bundled_libraries:
        lowered = filename.lower()
        if "openblas" in lowered:
            markers = ("name: openblas", "name: lapack")
        elif "gfortran" in lowered:
            markers = ("name: gcc runtime library", "gcc runtime library exception")
        elif "quadmath" in lowered:
            markers = ("name: libquadmath", "gnu lesser general public license")
        else:
            raise ValueError("NUMPY_BUNDLED_LIBRARY_LICENSE_UNSUPPORTED:" + filename)
        if not all(marker in combined for marker in markers):
            raise ValueError("NUMPY_BUNDLED_LIBRARY_TERMS_MISSING:" + filename)
    return result


def build(output):
    if sys.platform != "linux" or not (3, 11) <= sys.version_info[:2] < (3, 13):
        raise ValueError("Linux and Python 3.11 or 3.12 are required.")
    output = Path(output).absolute()
    if output.is_symlink():
        raise ValueError("Output must not be a symlink.")
    output = output.resolve()
    if output.exists() and any(output.iterdir()):
        raise ValueError("Output must be a new or empty directory.")
    if output == ROOT or ROOT in output.parents:
        raise ValueError("Stage the native installation outside the source checkout.")
    output.mkdir(parents=True, exist_ok=True)
    output = output.resolve()
    host = load_host(ROOT / "software_gpu/firefox_native_host.py")
    source_sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    dirty = bool(subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT))
    source_data = {}
    for name in host.PROJECT_SOURCES:
        source = ROOT / name
        if source.is_symlink():
            raise ValueError("Source symlinks are not supported.")
        data = source.read_bytes()
        destination = output / "snapshot" / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
        source_data[name] = data
    # Reuse the unchanged driver build entrypoint from the exact copied sources.
    host.install_project_imports(output / "snapshot", source_data)
    from software_gpu.drivers.native_bridge import build_driver_bridge
    import numpy as np
    numpy_root = Path(np.__file__).resolve().parent
    numpy_metadata = distribution("numpy")
    if numpy_metadata.version != np.__version__:
        raise ValueError("NUMPY_DISTRIBUTION_VERSION_MISMATCH")
    numpy_libs = numpy_root.parent / "numpy.libs"
    bundled_libraries = sorted(path.name for path in numpy_libs.glob("*") if path.is_file())
    licenses = collect_license_sources(ROOT, numpy_metadata, bundled_libraries)
    binary, native_receipt = build_driver_bridge(output / "native")
    for name, native_digest in native_receipt["source_sha256"].items():
        if digest(source_data["native/" + name]) != native_digest:
            raise ValueError("Native compile source differs from the pinned snapshot.")
    dependencies = [numpy_root]
    if numpy_libs.is_dir():
        dependencies.append(numpy_libs)
    dependency_hashes = {}
    for directory in dependencies:
        for path in sorted(directory.rglob("*")):
            relative = path.relative_to(directory.parent)
            if any(part in ("__pycache__", "tests") for part in relative.parts):
                continue
            if path.is_symlink():
                raise ValueError("Dependency symlinks are not supported.")
            if not path.is_file():
                continue
            data = path.read_bytes()
            destination = output / "deps" / relative
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
            dependency_hashes[relative.as_posix()] = digest(data)
    license_hashes = {}
    for name, data in sorted(licenses.items()):
        destination = output / name
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(data)
        license_hashes[name] = digest(data)
    python = Path(sys.executable).resolve()
    receipt = {"schema": host.BUILD_SCHEMA, "source_sha": source_sha, "source_dirty": dirty,
               "source_files_sha256": {name: digest(data) for name, data in sorted(source_data.items())},
               "binary_sha256": native_receipt["binary_sha256"],
               "native_build": native_receipt,
               "dependency_files_sha256": dependency_hashes,
               "dependencies_sha256": digest(json.dumps(dependency_hashes, sort_keys=True,
                                                         separators=(",", ":")).encode("utf-8")),
               "license_files_sha256": license_hashes,
               "python_sha256": digest(python.read_bytes()), "python_version": platform.python_version(),
               "python_executable": str(python), "numpy_version": np.__version__,
               "platform": platform.platform(), "machine": platform.machine(),
               "extension_id": host.EXTENSION_ID, "host_name": host.HOST_NAME,
               "installation_performed": False,
               "trust_scope": "Local launcher, pinned interpreter and system libraries remain trusted; no remote attestation."}
    raw = (json.dumps(receipt, sort_keys=True, indent=2) + "\n").encode("utf-8")
    receipt_digest = digest(raw)
    (output / "build-receipt.json").write_bytes(raw)
    # Bootstrap pins the receipt and exact host module BEFORE executing project code.
    # -I -S -B also excludes environment Python paths, site hooks and pyc writes.
    bootstrap = '''import hashlib, json, os, stat, sys
from pathlib import Path
root = Path(__file__).resolve().parent
expected = RECEIPT_DIGEST
def read_regular(path):
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "rb") as f:
        st = os.fstat(f.fileno())
        if not stat.S_ISREG(st.st_mode) or st.st_size > 1048576:
            raise SystemExit("ARE_LAUNCHER_FILE_TYPE_OR_SIZE")
        return f.read(1048577)
raw = read_regular(root / "build-receipt.json")
if hashlib.sha256(raw).hexdigest() != expected:
    raise SystemExit("ARE_LAUNCHER_RECEIPT_HASH")
receipt = json.loads(raw)
entry = root / "snapshot/software_gpu/firefox_native_host.py"
code = read_regular(entry)
if hashlib.sha256(code).hexdigest() != receipt["source_files_sha256"]["software_gpu/firefox_native_host.py"]:
    raise SystemExit("ARE_LAUNCHER_SOURCE_HASH")
namespace = {"__name__": "are_firefox_native_host", "__file__": str(entry)}
exec(compile(code, str(entry), "exec"), namespace)
raise SystemExit(namespace["main"](root, expected, sys.argv[1:]))
'''.replace("RECEIPT_DIGEST", repr(receipt_digest))
    (output / "bootstrap.py").write_text(bootstrap, encoding="utf-8")
    import shlex
    launcher = ("#!/bin/sh\nexec " + shlex.quote(str(python)) + " -I -S -B "
                + shlex.quote(str(output / "bootstrap.py")) + ' "$@"\n')
    (output / "run-host").write_text(launcher, encoding="utf-8")
    (output / "run-host").chmod(0o700)
    manifest = {"name": host.HOST_NAME, "description": "ARE bounded native CPU mesh renderer",
                "path": str(output / "run-host"), "type": "stdio",
                "allowed_extensions": [host.EXTENSION_ID]}
    manifest_path = output / (host.HOST_NAME + ".json")
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    installation = {"schema": "are.firefox-native-device-staging.v1", "build_receipt_sha256": receipt_digest,
                    "launcher_sha256": digest((output / "run-host").read_bytes()),
                    "bootstrap_sha256": digest((output / "bootstrap.py").read_bytes()),
                    "manifest_sha256": digest(manifest_path.read_bytes()),
                    "installation_performed": False}
    (output / "staging-receipt.json").write_text(json.dumps(installation, indent=2) + "\n", encoding="utf-8")
    (output / "INSTALL.md").write_text(
        "# Staged ARE Firefox native host\n\n"
        "This build has not installed or registered anything with Firefox. It supports Linux only.\n\n"
        "Review `build-receipt.json`, `staging-receipt.json` and the manifest before installation. "
        "The receipt records the base Git commit and the actual dirty-source hashes. "
        "The local launcher, Python interpreter and system libraries remain trusted; these hashes are not remote attestation.\n\n"
        "Exact project LICENSE.md/NOTICE and installed NumPy distribution licensing are in `licenses/`; "
        "their SHA-256 digests are recorded in the build receipt. This includes the installed wheel's "
        "terms for bundled OpenBLAS/LAPACK and GCC runtime libraries, when present. Retain these files.\n\n"
        "For an explicitly approved per-user installation, copy `space.arelogic.softwaregpu.json` "
        "into `~/.mozilla/native-messaging-hosts/`. Keep this staging directory at its current absolute path. "
        "The manifest permits only `are-softwaregpu-diagnostics@arelogic.space`. "
        "For testing, use a separate HOME and Firefox profile, not a production profile.\n\n"
        "The launcher uses the build machine's absolute Python interpreter path and the receipt pins that executable. "
        "This is a local environment-bound build, not a portable binary download. Build it on the target machine.\n\n"
        "The matching development add-on needs the `nativeMessaging` permission. "
        "This device renders bounded indexed 3D meshes through the existing native ARE CPU rasterizer. "
        "It does not replace the operating-system GPU, WebGPU adapter or Vulkan ICD. "
        "The public AMO-approved diagnostics package remains a separate release artifact.\n\n"
        "Remove the registered manifest to uninstall; the staged directory can then be removed. "
        "No native build runs while rendering.\n", encoding="utf-8")
    return {"output_dir": str(output), "manifest": str(manifest_path), "launcher": str(output / "run-host"),
            "build_receipt_sha256": receipt_digest, "binary_sha256": receipt["binary_sha256"],
            "source_sha": source_sha, "source_dirty": dirty, "project_files": len(source_data),
            "dependency_files": len(dependency_hashes), "license_files": len(license_hashes),
            "installation_performed": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", required=True)
    args = parser.parse_args()
    print(json.dumps(build(args.output_dir), indent=2))


if __name__ == "__main__":
    main()
