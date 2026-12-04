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
ANALYSIS_VERSION = 2
MAX_FILES = 10000
MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024
MAX_SHADER_SOURCE_BYTES = 16 * 1024 * 1024
MAX_TOTAL_BYTES = 8 * 1024 * 1024 * 1024
MAX_INCLUDES_PER_FILE = 8192
MAX_TOTAL_INCLUDES = 65536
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
PREFIX_HINTS = {
    "sm": "static-mesh", "sk": "skeletal-mesh", "m": "material",
    "mi": "material-instance", "t": "texture", "skel": "skeleton",
    "as": "animation", "bp": "blueprint",
}
PREPROCESSOR_DIRECTIVES = frozenset((
    "define", "elif", "else", "endif", "error", "if", "ifdef", "ifndef",
    "include", "line", "pragma", "undef", "warning",
))
DIRECTIVE = re.compile(r"^[^\S\r\n]*#[^\S\r\n]*([A-Za-z_][A-Za-z0-9_]*)\b")
FUNCTION_SYNTAX = re.compile(
    # Identifier return types may name structs; statement keywords cannot.
    # This still identifies syntax candidates without resolving any type.
    r"\b(?!(?:return|else|if|for|while|do|switch|case|default|break|continue|discard)\b)"
    r"[A-Za-z_][A-Za-z0-9_]*"
    r"\s+[A-Za-z_][A-Za-z0-9_]*\s*\([^(){};]*\)"
    r"\s*(?::\s*[A-Za-z_][A-Za-z0-9_]*\s*)?(?:\{|;)")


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
    stem = Path(relative).stem.lower()
    names = re.split(r"[^A-Za-z0-9]+", stem)
    hints = {hint for token, hint in KNOWN_HINTS.items() if token in names}
    prefix, separator, name = stem.partition("_")
    if separator and name and prefix in PREFIX_HINTS:
        hints.add(PREFIX_HINTS[prefix])
    return sorted(hints)


def _logical_lines(text: str):
    """Splice escaped physical newlines before recognizing comments/directives.

    Segment origins retain physical line numbers without a per-character map.
    No macros or conditional branches are evaluated.
    """
    parts, origins, length, line_number = [], [], 0, 0
    for physical in re.finditer(r"[^\r\n]*(?:\r\n|\r|\n|$)", text):
        line = physical.group()
        if not line:
            continue
        line_number += 1
        origins.append((length, line_number))
        ending = "\r\n" if line.endswith("\r\n") else line[-1:] if line.endswith(("\r", "\n")) else ""
        continued = bool(ending) and line[:-len(ending)].endswith("\\")
        part = line[:-(len(ending) + 1)] if continued else line
        parts.append(part)
        length += len(part)
        if not continued:
            yield "".join(parts), origins, line_number
            parts, origins, length = [], [], 0
    if parts:
        yield "".join(parts), origins, line_number


def _blank(text: str) -> str:
    return re.sub(r"[^\r\n]+", lambda match: " " * len(match.group()), text)


def _lex_line(text: str, in_block: bool, prefix: str) -> tuple[str, str, bool, str]:
    """Return comment-free operand text and comment/string-free syntax text.

    Angle header names are opaque literals only after an exact include token.
    This is lexical inspection, not HLSL parsing or include resolution.
    """
    visible, syntax = [], []
    index = start = 0
    while index < len(text):
        if in_block or text.startswith("/*", index):
            visible.append(text[start:index]); syntax.append(text[start:index])
            end = text.find("*/", index if in_block else index + 2)
            in_block = end < 0
            end = len(text) if in_block else end + 2
            # A block comment is whitespace even across physical newlines;
            # those newlines do not finish an in-progress directive. Keep the
            # character count so original segment offsets still locate '#'.
            masked = " " * (end - index)
            visible.append(masked); syntax.append(masked)
            index = start = end
            continue
        if text.startswith("//", index):
            visible.append(text[start:index]); syntax.append(text[start:index])
            masked = _blank(text[index:])
            visible.append(masked); syntax.append(masked)
            index = start = len(text)
            break
        char = text[index]
        if char in ('"', "'") or (char == "<" and prefix == "operand"):
            visible.append(text[start:index]); syntax.append(text[start:index])
            closing = ">" if char == "<" else char
            end = index + 1
            while end < len(text) and text[end] != closing:
                _need(text[end] not in "\r\n", "UNREAL_SHADER_SOURCE_LEXICAL")
                if char != "<" and text[end] == "\\":
                    end += 1
                end += 1
            _need(end < len(text), "UNREAL_SHADER_SOURCE_LEXICAL")
            end += 1
            visible.append(text[index:end]); syntax.append(_blank(text[index:end]))
            index = start = end
            prefix = "other"
            continue
        if prefix == "leading" and not char.isspace():
            prefix = "directive" if char == "#" else "other"
        elif prefix == "directive" and not char.isspace():
            token = re.match(r"[A-Za-z_][A-Za-z0-9_]*", text[index:])
            if token:
                prefix = "operand" if token.group() == "include" else "other"
                index += len(token.group())
                if token.group() in ("error", "warning"):
                    # DXC reads user diagnostics as raw text to the end of
                    # this spliced line, including unmatched quotes/comments.
                    break
                continue
            prefix = "other"
        elif prefix == "operand" and not char.isspace():
            prefix = "other"
        index += 1
    visible.append(text[start:]); syntax.append(text[start:])
    return "".join(visible), "".join(syntax), in_block, prefix


def _include_metadata(operand: str, line: int) -> dict:
    kind, path = "macro", None
    quoted = re.fullmatch(r'"([^"\r\n]+)"', operand)
    angled = re.fullmatch(r"<([^>\r\n]+)>", operand)
    if quoted or angled:
        kind = "quoted" if quoted else "angle"
        path = (quoted or angled).group(1)
    path_class = "unresolved"
    if path is not None and "\\" not in path and not re.match(r"[A-Za-z]:", path):
        path_class = "virtual" if path.startswith("/") else "relative"
    return {"line": line, "operand": operand, "kind": kind, "path": path,
            "path_class": path_class, "resolution": "not_attempted",
            "conditional_evaluation": False}


def _shader_source_metadata(raw: bytes) -> dict:
    _need(len(raw) <= MAX_SHADER_SOURCE_BYTES, "UNREAL_SHADER_SOURCE_LIMIT")
    try:
        text = raw.decode("utf-8-sig", errors="strict")
    except UnicodeDecodeError:
        raise UnrealPreflightError("UNREAL_SHADER_SOURCE_ENCODING") from None
    _need("\0" not in text, "UNREAL_SHADER_SOURCE_LEXICAL")
    includes, syntax = [], []
    in_block, preprocessor, line_count = False, False, 0
    visible_parts, code_parts, pending_origins = [], [], []
    pending_length, prefix = 0, "leading"
    for logical, origins, line_count in _logical_lines(text):
        visible, code, in_block, prefix = _lex_line(logical, in_block, prefix)
        visible_parts.append(visible)
        code_parts.append(code)
        pending_origins.extend((offset + pending_length, line) for offset, line in origins)
        pending_length += len(logical)
        if in_block:
            continue
        visible, code = "".join(visible_parts), "".join(code_parts)
        directive = DIRECTIVE.match(visible)
        if directive:
            token = directive.group(1)
            preprocessor |= token in PREPROCESSOR_DIRECTIVES
            if token == "include":
                _need(len(includes) < MAX_INCLUDES_PER_FILE, "UNREAL_SHADER_INCLUDE_COUNT_LIMIT")
                position = visible.index("#")
                physical_line = next(line for offset, line in reversed(pending_origins) if offset <= position)
                includes.append(_include_metadata(visible[directive.end():].strip(), physical_line))
            # A macro replacement containing a function is not a declaration.
            syntax.append(_blank(code))
        else:
            syntax.append(code)
        visible_parts, code_parts, pending_origins = [], [], []
        pending_length, prefix = 0, "leading"
    _need(not in_block, "UNREAL_SHADER_SOURCE_LEXICAL")
    markers = {
        "ue_shader_include": any(item["path"] is not None and item["path"].startswith(
            ("/Engine/", "/Material/", "/Plugin/")) for item in includes),
        "hlsl_entrypoint": bool(FUNCTION_SYNTAX.search("".join(syntax))),
        "preprocessor": preprocessor,
    }
    _need(any(markers.values()), "UNREAL_SHADER_SOURCE_MARKERS")
    return {"encoding": "utf-8", "lines": line_count, "include_count": len(includes),
            "markers": markers, "includes": includes, "analysis_version": ANALYSIS_VERSION,
            "analysis_mode": "lexical-unpreprocessed", "conditional_evaluation": False,
            "hlsl_entrypoint_semantics": "syntax-candidate-not-compiled-or-bound"}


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
        "recognition_basis": "extension-only",
    }
    if extension in (".uasset", ".umap"):
        result["signature"] = "uasset-package-magic" if prefix == UASSET_MAGIC else "magic-mismatch"
        _need(result["signature"] == "uasset-package-magic", "UNREAL_UASSET_MAGIC")
        result["recognition_basis"] = "extension+legacy-package-tag"
        result["logical_type_hints"] = _logical_hints(relative)
        result["logical_type_hints_basis"] = "filename-heuristic"
        if extension == ".umap":
            result["container_semantics"] = "opaque-unparsed"
    elif extension in SHADER_EXTENSIONS:
        if is_source:
            result["recognition_basis"] = "extension+lexical-source"
            result["source"] = _shader_source_metadata(raw)
        else:
            result["shader_bytecode"] = "opaque-unparsed"
    else:
        result["logical_type_hints"] = _logical_hints(relative)
        result["logical_type_hints_basis"] = "filename-heuristic"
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
    total_includes = 0
    for relative, path in _iter_files(root):
        extension = path.suffix.lower()
        if extension not in ASSET_EXTENSIONS and extension not in SHADER_EXTENSIONS:
            ignored.append(relative)
            continue
        record = _record(relative, path, MAX_TOTAL_BYTES - total_bytes)
        total_includes += record.get("source", {}).get("include_count", 0)
        _need(total_includes <= MAX_TOTAL_INCLUDES, "UNREAL_TOTAL_INCLUDE_COUNT_LIMIT")
        records.append(record)
        total_bytes += record["bytes"]
    assets = [item for item in records if item["kind"] in ASSET_EXTENSIONS.values()]
    shaders = [item for item in records if item["kind"] in SHADER_EXTENSIONS.values()]
    return {
        "protocol": PROTOCOL,
        "analysis_version": ANALYSIS_VERSION,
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
            output.write_text(encoded, encoding="utf-8", newline="\n")
        else:
            print(encoded, end="")
    except (OSError, UnrealPreflightError) as exc:
        print(f"UNREAL_PREFLIGHT_REJECTED:{exc}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
