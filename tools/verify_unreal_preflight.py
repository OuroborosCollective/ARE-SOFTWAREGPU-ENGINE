"""Run the actual offline CLI on pinned upstream shader bytes and negative files.

This verifies recognition and source provenance. It does not execute HLSL,
invoke Unreal Engine, import a material graph or render a frame.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys


ROOT = Path(__file__).resolve().parents[1]
REFERENCE = ROOT / "software_gpu/tests/fixtures/unreal_shader_reference"
UPSTREAM_REVISION = "6eb1f092c05ec593dccb83f9b110fb1abaf754bb"
ORIGINAL_BLOBS = {
    "PixelShader.usf": "e804b449d2c4fd0f1c9cea7283a2061fd8b1afdf",
    "License.txt": "adf0dc733c2f3dcd4d3435db82dd714c9c7afbc0",
}
SOURCES = (
    "tools/unreal_asset_probe.py",
    "tools/verify_unreal_preflight.py",
    "software_gpu/tests/fixtures/unreal_shader_reference/manifest.json",
    "software_gpu/tests/fixtures/unreal_shader_reference/PixelShader.usf.b64",
    "software_gpu/tests/fixtures/unreal_shader_reference/License.txt",
)


def _sha(data):
    return hashlib.sha256(data).hexdigest()


def _bindings():
    return {name: _sha((ROOT / name).read_bytes()) for name in SOURCES}


def _cli(root, output):
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", ARE_LEARNING_DB="off")
    return subprocess.run(
        [sys.executable, "-m", "tools.unreal_asset_probe", str(root), "--output", str(output)],
        cwd=ROOT, env=env, capture_output=True, text=True, timeout=30,
    )


def verify(output):
    if not __debug__:
        raise RuntimeError("UNREAL_EVIDENCE_ASSERTIONS_REQUIRED")
    output = Path(output).resolve()
    if output == REFERENCE.resolve() or REFERENCE.resolve() in output.parents:
        raise ValueError("UNREAL_EVIDENCE_OUTPUT_INSIDE_REFERENCE")
    output.mkdir(parents=True, exist_ok=False)
    before = _bindings()
    stored_before = {path.name: path.read_bytes() for path in REFERENCE.iterdir() if path.is_file()}
    reference_before = {name: raw for name, raw in stored_before.items() if not name.endswith(".b64")}
    manifest = json.loads(stored_before["manifest.json"])
    assert manifest["revision"] == UPSTREAM_REVISION
    assert manifest["input_class"] == "upstream_shader_source_unmodified"
    assert manifest["upstream_compilation_replicated"] is False
    assert {item["path"] for item in manifest["files"]} == set(ORIGINAL_BLOBS)
    for item in manifest["files"]:
        if item.get("storage_encoding") == "base64":
            encoded = stored_before[item["storage_path"]]
            assert encoded.endswith(b"\n") and b"\r" not in encoded
            raw = base64.b64decode(encoded[:-1], validate=True)
        else:
            raw = stored_before[item["path"]]
        reference_before[item["path"]] = raw
        git_blob = hashlib.sha1(b"blob " + str(len(raw)).encode() + b"\0" + raw).hexdigest()
        assert git_blob == ORIGINAL_BLOBS[item["path"]] == item["git_blob"]
        assert _sha(raw) == item["sha256"] and len(raw) == item["bytes"]

    materialized = output / REFERENCE.name
    materialized.mkdir()
    for name, raw in reference_before.items():
        (materialized / name).write_bytes(raw)
    first, second = output / "reference-first.json", output / "reference-retry.json"
    for destination in (first, second):
        run = _cli(materialized, destination)
        assert run.returncode == 0, (run.returncode, run.stderr)
    assert first.read_bytes() == second.read_bytes(), "non-deterministic CLI receipt"
    assert b"\r" not in first.read_bytes() and first.read_bytes().endswith(b"\n"), "non-canonical receipt newlines"
    receipt = json.loads(first.read_bytes())
    assert receipt["protocol"] == "are.unreal-preflight.v1" and receipt["analysis_version"] == 2
    assert receipt["authority"] == "offline-derived"
    assert all(receipt[name] is False for name in
               ("renderer_admission", "shader_compilation", "package_parsing"))
    assert receipt["recognized_asset_count"] == 0 and receipt["recognized_shader_count"] == 1
    shader = receipt["shaders"][0]
    assert shader["path"] == "PixelShader.usf" and shader["sha256"] == _sha(reference_before["PixelShader.usf"])
    assert shader["recognition_basis"] == "extension+lexical-source"
    source = shader["source"]
    assert source["analysis_version"] == 2 and source["analysis_mode"] == "lexical-unpreprocessed"
    assert source["conditional_evaluation"] is False
    assert source["hlsl_entrypoint_semantics"] == "syntax-candidate-not-compiled-or-bound"
    assert source["include_count"] == 1 and len(source["includes"]) == 1
    include = source["includes"][0]
    assert include["line"] == 5 and include["path"] == "/Engine/Public/Platform.ush"
    assert include["kind"] == "quoted" and include["path_class"] == "virtual"
    assert include["resolution"] == "not_attempted" and include["conditional_evaluation"] is False

    cases = (
        ("comment", "Comment.usf", b'/*\n#include "/Engine/Private/Common.ush"\nfloat4 MainPS() { return 1; }\n*/\n',
         "UNREAL_SHADER_SOURCE_MARKERS"),
        ("map", "Map.umap", b"not-an-unreal-package", "UNREAL_UASSET_MAGIC"),
    )
    rejected = []
    for label, name, raw, expected in cases:
        folder = output / ("negative-" + label)
        folder.mkdir()
        path = folder / name
        path.write_bytes(raw)
        destination = output / ("rejected-" + label + ".json")
        run = _cli(folder, destination)
        (output / ("rejected-" + label + ".stderr.txt")).write_text(run.stderr, encoding="utf-8")
        assert run.returncode == 2 and expected in run.stderr, (label, run.returncode, run.stderr)
        assert not destination.exists() and path.read_bytes() == raw
        rejected.append({"case": label, "exit_code": run.returncode, "error": expected,
                         "input_class": "generated_negative_fixture"})

    assert reference_before == {path.name: path.read_bytes() for path in materialized.iterdir() if path.is_file()}
    assert stored_before == {path.name: path.read_bytes() for path in REFERENCE.iterdir() if path.is_file()}
    assert before == _bindings(), "source changed during verification"
    report = {
        "protocol": "are.unreal-preflight-cli-evidence.v1",
        "input_class": "pinned_upstream_shader_and_generated_negative_fixtures",
        "upstream_revision": UPSTREAM_REVISION,
        "upstream_original_blobs_verified": ORIGINAL_BLOBS,
        "original_usf_file_count": 1,
        "original_source_bytes": len(reference_before["PixelShader.usf"]),
        "actual_cli_invocations": 4,
        "repeat_receipt_identical": True,
        "receipt_sha256": _sha(first.read_bytes()),
        "original_input_bytes_unchanged": True,
        "literal_include_count": 1,
        "rejections": rejected,
        "unreal_runtime_executed": False,
        "shader_compilation_performed": False,
        "material_binding_proven": False,
        "renderer_admission": False,
        "source_sha256": before,
    }
    (output / "report.json").write_text(json.dumps(report, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args(argv)
    print(json.dumps(verify(args.output), sort_keys=True))


if __name__ == "__main__":
    main()
