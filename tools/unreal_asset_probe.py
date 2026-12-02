"""Bounded, read-only Unreal Engine asset and shader recognizer.

This module deliberately does not parse UAsset exports, execute Unreal shader
code, decode Pak/IoStore containers, or admit anything to the ARE renderer.
It produces deterministic provenance for offline routing decisions only.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from typing import Iterable

PROTOCOL = "are.unreal-preflight.v1"
MAX_FILES = 10000
MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024
MAX_SHADER_SOURCE_BYTES = 16 * 1024 * 1024
MAX_TOTAL_BYTES = 8 * 1024 * 1024 * 1024
UASSET_MAGIC = bytes.fromhex("c1832a9e")

ASSET_EXTENSIONS = {
    ".uasset": "uasset-package",
    ".uexp": "uexp-export",
    ".ubulk": "ubulk-bulk-data",
    ".umap": "umap-level-package",
    ".pak": "pak-container",
    ".utoc": "iostore-toc",
    ".ucas": "iostore-container",
}
SHADER_EXTENSIONS = {
    ".usf": "shader-source",
    ".ush": "shader-include",
    ".ushaderbytecode": "shader-bytecode",
    ".shaderbytecode": "shader-bytecode",
    ".ushaderprecache": "shader-precaching-data",
}
KNOWN_HINTS = {
    "animsequence": "animation",
    "animation": "animation",
    "blueprint": "blueprint",
    "materialinstance": "material-instance",
    "material": "material",
    "skeletalmesh": "skeletal-mesh",
    "skeleton": "skeleton",
    "staticmesh": "static-mesh",
    "texture2d": "texture",
    "texture": "texture",
    "world": "world",
}


class UnrealPreflightError(ValueError):
    """Stable fail-closed error code for invalid probe inputs."""


def _need(condition: bool, code: str) -> None:
    if not condition:
        raise UnrealPreflightError(code)


def _safe_relative(path: Path, root: Path) -> str:
    try:
        relative = path.resolve(strict=True).relative_to(root.resolve(strict=True))
    except (OSError, RuntimeError, ValueError):
        raise UnrealPreflightError("UNREAL_PATH_OUTSIDE_ROOT") from None
    _need(not path.is_symlink(), "UNREAL_SYMLINK_UNSUPPORTED")
    return relative.as_posix()


def _iter_files(root: Path) -> Iterable[tuple[str, Path]]:
    _need(root.exists() and root.is_dir() and not root.is_symlink(), "UNREAL_ROOT_INVALID")
    files = []
    def scan_error(_error: OSError) -> None:
        raise UnrealPreflightError("UNREAL_SCAN_FAILED") from None

    for current, directories, filenames in os.walk(root, onerror=scan_error, followlinks=False):
        parent = Path(current)
        if any((parent / name).is_symlink() for name in directories):
            raise UnrealPreflightError("UNREAL_SYMLINK_UNSUPPORTED")
        for name in filenames:
            path = parent / name
            if path.is_symlink():
                raise UnrealPreflightError("UNREAL_SYMLINK_UNSUPPORTED")
            if path.is_file():
                _need(len(files) < MAX_FILES, "UNREAL_FILE_COUNT_LIMIT")
                files.append((_safe_relative(path, root), path))
    return sorted(files, key=lambda item: item[0])


def _logical_hints(relative: str) -> list[str]:
    names = re.split(r"[^A-Za-z0-9]+", Path(relative).stem.lower())
    return sorted({hint for token, hint in KNOWN_HINTS.items() if token in names})


def _shader_source_metadata(raw: bytes) -> dict:
    _need(len(raw) <= MAX_SHADER_SOURCE_BYTES, "UNREAL_SHADER_SOURCE_LIMIT")
    try:
        text = raw.decode("utf-8-sig", errors="strict")
    except UnicodeDecodeError:
        raise UnrealPreflightError("UNREAL_SHADER_SOURCE_ENCODING") from None
    lines = text.splitlines()
    includes = sum(1 for line in lines if line.lstrip().startswith("#include"))
    markers = {
        "ue_shader_include": "/Engine/" in text or "/Material/" in text,
        "hlsl_entrypoint": bool(re.search(
            r"\b(?:(?:float|half|double|int|uint|bool)(?:[1-4](?:x[1-4])?)?|void)\s+[A-Za-z_]\w*\s*\(", text)),
        "preprocessor": any(line.lstrip().startswith("#") for line in lines),
    }
    _need(markers["preprocessor"] or markers["ue_shader_include"], "UNREAL_SHADER_SOURCE_MARKERS")
    return {"encoding": "utf-8", "lines": len(lines), "include_count": includes, "markers": markers}


def _hash_file(path: Path, size: int, remaining_bytes: int, *, retain: bool) -> tuple[str, bytes, bytes]:
    _need(0 <= size <= MAX_FILE_BYTES, "UNREAL_FILE_SIZE_LIMIT")
    _need(size <= remaining_bytes, "UNREAL_TOTAL_SIZE_LIMIT")
    digest = hashlib.sha256()
    prefix = bytearray()
    chunks = []
    actual_size = 0
    with path.open("rb") as source:
        while chunk := source.read(1024 * 1024):
            actual_size += len(chunk)
            _need(actual_size <= size, "UNREAL_FILE_CHANGED")
            _need(actual_size <= remaining_bytes, "UNREAL_TOTAL_SIZE_LIMIT")
            if len(prefix) < 4:
                prefix.extend(chunk[:4 - len(prefix)])
            if retain:
                chunks.append(chunk)
            digest.update(chunk)
    _need(actual_size == size, "UNREAL_FILE_CHANGED")
    return digest.hexdigest(), bytes(prefix), b"".join(chunks)


def _record(relative: str, path: Path, remaining_bytes: int) -> dict:
    extension = path.suffix.lower()
    kind = ASSET_EXTENSIONS.get(extension) or SHADER_EXTENSIONS.get(extension)
    if kind is None:
        return {"path": relative, "recognized": False, "reason": "extension-not-supported"}
    size = path.stat().st_size
    is_source = kind in ("shader-source", "shader-include")
    if is_source:
        _need(size <= MAX_SHADER_SOURCE_BYTES, "UNREAL_SHADER_SOURCE_LIMIT")
    digest, prefix, raw = _hash_file(path, size, remaining_bytes, retain=is_source)
    result = {
        "path": relative,
        "bytes": size,
        "sha256": digest,
        "recognized": True,
        "kind": kind,
    }
    if extension == ".uasset":
        result["signature"] = "uasset-package-magic" if prefix == UASSET_MAGIC else "magic-mismatch"
        _need(result["signature"] == "uasset-package-magic", "UNREAL_UASSET_MAGIC")
        result["logical_type_hints"] = _logical_hints(relative)
    elif extension in SHADER_EXTENSIONS:
        if is_source:
            result["source"] = _shader_source_metadata(raw)
        else:
            result["shader_bytecode"] = "opaque-unparsed"
    else:
        result["logical_type_hints"] = _logical_hints(relative)
        result["container_semantics"] = "opaque-unparsed"
    return result


def inspect_directory(root_dir: str | Path) -> dict:
    """Create a deterministic, read-only Unreal provenance receipt.

    Recognition is deliberately extension/signature based. No file is changed,
    no package export is interpreted, and no shader is compiled or executed.
    """
    root_path = Path(root_dir)
    _need(not root_path.is_symlink(), "UNREAL_ROOT_INVALID")
    root = root_path.resolve(strict=True)
    records = []
    ignored = []
    total_bytes = 0
    for relative, path in _iter_files(root):
        extension = path.suffix.lower()
        if extension not in ASSET_EXTENSIONS and extension not in SHADER_EXTENSIONS:
            ignored.append(relative)
            continue
        record = _record(relative, path, MAX_TOTAL_BYTES - total_bytes)
        records.append(record)
        total_bytes += record["bytes"]
    assets = [item for item in records if item["kind"] in ASSET_EXTENSIONS.values()]
    shaders = [item for item in records if item["kind"] in SHADER_EXTENSIONS.values()]
    return {
        "protocol": PROTOCOL,
        "authority": "offline-derived",
        "renderer_admission": False,
        "shader_compilation": False,
        "package_parsing": False,
        "root_name": root.name,
        "files": records,
        "assets": assets,
        "shaders": shaders,
        "ignored_files": ignored,
        "recognized_asset_count": len(assets),
        "recognized_shader_count": len(shaders),
        "total_bytes": total_bytes,
    }


def _validate_output(output: Path, root_dir: str | Path) -> None:
    _need(not output.is_symlink(), "UNREAL_OUTPUT_INVALID")
    root = Path(root_dir).resolve(strict=True)
    destination = output.resolve(strict=False)
    try:
        destination.relative_to(root)
    except ValueError:
        pass
    else:
        raise UnrealPreflightError("UNREAL_OUTPUT_INVALID")
    if not output.exists():
        return
    target = output.stat()
    target_identity = target.st_dev, target.st_ino
    for _relative, source in _iter_files(root):
        info = source.stat()
        _need((info.st_dev, info.st_ino) != target_identity, "UNREAL_OUTPUT_INVALID")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Read-only Unreal Engine asset/shader recognizer")
    parser.add_argument("root", type=Path, help="directory containing Unreal files")
    parser.add_argument("--output", type=Path, help="write deterministic JSON receipt")
    args = parser.parse_args(argv)
    try:
        receipt = inspect_directory(args.root)
        encoded = json.dumps(receipt, indent=2, sort_keys=True) + "\n"
        if args.output:
            output = args.output
            _validate_output(output, args.root)
            output.parent.mkdir(parents=True, exist_ok=True)
            output.write_text(encoded, encoding="utf-8")
        else:
            print(encoded, end="")
    except (OSError, UnrealPreflightError) as exc:
        print(f"UNREAL_PREFLIGHT_REJECTED:{exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
