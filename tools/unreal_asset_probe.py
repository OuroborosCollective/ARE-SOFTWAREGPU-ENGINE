"""Bounded, read-only Unreal Engine asset and shader recognizer.

This module deliberately does not parse UAsset exports, execute Unreal shader
code, decode Pak/IoStore containers, or admit anything to the ARE renderer.
It produces deterministic provenance for offline routing decisions only.
"""
from __future__ import annotations

import argparse
import hashlib
import json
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
    for path in root.rglob("*"):
        if path.is_symlink():
            raise UnrealPreflightError("UNREAL_SYMLINK_UNSUPPORTED")
        if path.is_file():
            files.append((_safe_relative(path, root), path))
    _need(len(files) <= MAX_FILES, "UNREAL_FILE_COUNT_LIMIT")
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
        "hlsl_entrypoint": bool(re.search(r"\b(float|half|void)\s+[A-Za-z_]\w*\s*\(", text)),
        "preprocessor": any(line.lstrip().startswith("#") for line in lines),
    }
    _need(markers["preprocessor"] or markers["ue_shader_include"], "UNREAL_SHADER_SOURCE_MARKERS")
    return {"encoding": "utf-8", "lines": len(lines), "include_count": includes, "markers": markers}


def _record(relative: str, path: Path) -> dict:
    extension = path.suffix.lower()
    kind = ASSET_EXTENSIONS.get(extension) or SHADER_EXTENSIONS.get(extension)
    if kind is None:
        return {"path": relative, "recognized": False, "reason": "extension-not-supported"}
    size = path.stat().st_size
    _need(0 <= size <= MAX_FILE_BYTES, "UNREAL_FILE_SIZE_LIMIT")
    raw = path.read_bytes()
    _need(len(raw) == size, "UNREAL_FILE_CHANGED")
    result = {
        "path": relative,
        "bytes": size,
        "sha256": hashlib.sha256(raw).hexdigest(),
        "recognized": True,
        "kind": kind,
    }
    if extension == ".uasset":
        result["signature"] = "uasset-package-magic" if raw[:4] == UASSET_MAGIC else "magic-mismatch"
        _need(result["signature"] == "uasset-package-magic", "UNREAL_UASSET_MAGIC")
        result["logical_type_hints"] = _logical_hints(relative)
    elif extension in SHADER_EXTENSIONS:
        if kind in ("shader-source", "shader-include"):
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
    root = Path(root_dir).resolve(strict=True)
    records = []
    ignored = []
    total_bytes = 0
    for relative, path in _iter_files(root):
        extension = path.suffix.lower()
        if extension not in ASSET_EXTENSIONS and extension not in SHADER_EXTENSIONS:
            ignored.append(relative)
            continue
        record = _record(relative, path)
        records.append(record)
        total_bytes += record["bytes"]
        _need(total_bytes <= MAX_TOTAL_BYTES, "UNREAL_TOTAL_SIZE_LIMIT")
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Read-only Unreal Engine asset/shader recognizer")
    parser.add_argument("root", type=Path, help="directory containing Unreal files")
    parser.add_argument("--output", type=Path, help="write deterministic JSON receipt")
    args = parser.parse_args(argv)
    try:
        receipt = inspect_directory(args.root)
    except (OSError, UnrealPreflightError) as exc:
        print(f"UNREAL_PREFLIGHT_REJECTED:{exc}", file=sys.stderr)
        return 2
    encoded = json.dumps(receipt, indent=2, sort_keys=True) + "\n"
    if args.output:
        output = args.output
        _need(not output.exists() or not output.is_symlink(), "UNREAL_OUTPUT_INVALID")
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(encoded, encoding="utf-8")
    else:
        print(encoded, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
