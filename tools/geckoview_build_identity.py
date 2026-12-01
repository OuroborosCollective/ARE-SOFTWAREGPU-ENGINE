#!/usr/bin/env python3
"""Bind the isolated GeckoView build to a clean, committed source checkout."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
GECKOVIEW_VERSION = "161.0.20261118180411"
SCHEMA = "are.geckoview-build.v1"
PROTOTYPE = "android/geckoview-prototype"
NATIVE_SOURCES = tuple(sorted((
    "native/raster/core.hpp",
    "native/symbolic/core.hpp",
    f"{PROTOTYPE}/src/main/cpp/triangle_scene.hpp",
    f"{PROTOTYPE}/src/main/cpp/native_renderer.cpp",
    f"{PROTOTYPE}/src/main/cpp/CMakeLists.txt",
)))
SOURCE_SCOPES = (
    PROTOTYPE,
    "native/raster",
    "native/symbolic",
    "tools/geckoview_build_identity.py",
)
# Only known local build products are excluded, not arbitrary gitignore rules.
GENERATED_PREFIXES = tuple(f"{PROTOTYPE}/{name}/" for name in (
    "build", ".gradle", ".cxx", ".kotlin", ".externalNativeBuild",
))
LOCAL_CONFIGURATION = f"{PROTOTYPE}/local.properties"


class BuildIdentityError(ValueError):
    """The requested source identity could not be established."""


def _git(root, *arguments):
    result = subprocess.run(
        ["git", "-C", str(root), *arguments], capture_output=True, check=False,
    )
    if result.returncode:
        raise BuildIdentityError(
            "Git source verification failed: " + result.stderr.decode("utf-8", errors="replace").strip()
        )
    return result.stdout


def _source_bytes(root, relative):
    path = root / relative
    if any(part.is_symlink() for part in (path, *path.parents) if part != root and root in part.parents):
        raise BuildIdentityError(f"Source must not be a symlink: {relative}")
    if not path.is_file():
        raise BuildIdentityError(f"Required source is missing or not a regular file: {relative}")
    return path.read_bytes()


def native_manifest(root=ROOT):
    """Return the ordered byte lengths and SHA-256 digests of native inputs."""
    root = Path(root).resolve()
    result = []
    for relative in NATIVE_SOURCES:
        data = _source_bytes(root, relative)
        result.append({"path": relative, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
    return result


def _fingerprint(manifest):
    data = json.dumps(manifest, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(data).hexdigest()


def native_fingerprint(root=ROOT):
    """Hash the canonical native manifest; this alone asserts no Git provenance."""
    return _fingerprint(native_manifest(root))


def _assert_revision(root, sha):
    if not isinstance(sha, str) or not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise BuildIdentityError("Source SHA must be exactly 40 lowercase hexadecimal characters")
    if _git(root, "rev-parse", "HEAD").decode().strip() != sha:
        raise BuildIdentityError("Requested source SHA differs from Git HEAD")
    if _git(root, "status", "--porcelain", "--untracked-files=no").strip():
        raise BuildIdentityError("Tracked source checkout is dirty; commit the intended sources before building")


def build_identity(sha, root=ROOT):
    """Verify actual source bytes against HEAD before producing build metadata."""
    root = Path(root).resolve()
    _assert_revision(root, sha)

    # Do not let an ignore rule conceal a new Java, extension, or native input.
    untracked = _git(root, "ls-files", "--others", "-z", "--", *SOURCE_SCOPES)
    for raw in untracked.split(b"\0"):
        if not raw:
            continue
        relative = raw.decode("utf-8")
        if relative == LOCAL_CONFIGURATION or relative.startswith(GENERATED_PREFIXES):
            continue
        raise BuildIdentityError(f"Untracked source would change the claimed build: {relative}")

    # Read committed blobs, independently of index assume-unchanged/skip-worktree
    # flags. A clean status alone is insufficient evidence of matching bytes.
    committed = _git(root, "ls-tree", "-r", "-z", "--full-tree", "HEAD", "--", *SOURCE_SCOPES)
    verified = {}
    for raw in committed.split(b"\0"):
        if not raw:
            continue
        header, encoded_path = raw.split(b"\t", 1)
        mode, object_type, blob = header.split(b" ")
        relative = encoded_path.decode("utf-8")
        if object_type != b"blob" or mode not in (b"100644", b"100755"):
            raise BuildIdentityError(f"Source must be a committed regular file: {relative}")
        data = _source_bytes(root, relative)
        git_blob = hashlib.sha1(f"blob {len(data)}\0".encode() + data).hexdigest()
        if git_blob != blob.decode():
            raise BuildIdentityError(f"Source bytes differ from the committed revision: {relative}")
        if relative in NATIVE_SOURCES:
            verified[relative] = data

    missing = sorted(set(NATIVE_SOURCES) - verified.keys())
    if missing:
        raise BuildIdentityError("Native source is not committed: " + ", ".join(missing))
    manifest = [
        {"path": relative, "bytes": len(verified[relative]),
         "sha256": hashlib.sha256(verified[relative]).hexdigest()}
        for relative in NATIVE_SOURCES
    ]
    _assert_revision(root, sha)
    if native_manifest(root) != manifest:
        raise BuildIdentityError("Native source changed while establishing build identity")
    return {
        "schema": SCHEMA,
        "source_sha": sha,
        "geckoview_version": GECKOVIEW_VERSION,
        "native_source_sha256": _fingerprint(manifest),
        "native_sources": manifest,
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sha", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args(argv)
    try:
        identity = build_identity(args.sha)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(identity, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    except (BuildIdentityError, OSError) as error:
        print(f"GeckoView build identity rejected: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
