"""Feed our game models to the World Forge Blender queue so ARE SoftwareGPU keeps learning (owner choice 2026-12-13).

The SoftwareGPU learns only from completed authoring jobs: a model exported by `worldforge-blender` and rendered by
`are-worldforge-review`. Since the last Ashen Forge order (2026-11-25) none arrived. This feeder submits up to LIMIT not
yet submitted .fbx/.glb models of the game's private art per run through the real `worldforge-blender submit`. It never
submits a file twice (by content hash), skips links, files outside the art roots and sources over MAX_BYTES, and keeps a
failed submission for the next run. State: export-receipts/fed-game-models.json.
"""
import argparse
import hashlib
import re
import json
import os
import subprocess
import struct
import sys
import tempfile
from pathlib import Path

ART_ROOTS = (Path("/var/lib/unityarpg/workspaces/are-arpg-village-palisade-clean-native-20261116/Assets/PrivateArt"),
             # Owner 2026-12-17: the static (unrigged, reduced) versions of the owner's undead; the rigged prefabs carry skins.
             Path("/var/lib/unityarpg/.local/share/are-arpg/learning-extra"))
# Owner 2026-12-17: 72 of 83 fed models were numbered variants of one grass tuft. A family (folder plus the name without its
# trailing __NNNN / _NNNN number) feeds at most this many models.
MAX_PER_FAMILY = 3
STATE = Path("/var/lib/unityarpg/.local/state/are-softwaregpu/export-receipts/fed-game-models.json")
MAX_BYTES = 64 * 1024 * 1024
LIMIT = 20
FAILED_JOBS = Path("/var/lib/unityarpg/.local/share/are-arpg/worldforge-blender/failed")
MAX_QUEUE_FAILURES = 3  # first try plus two retries, then the model is quarantined
MAX_PREPARE_FAILURES = 3  # same bound for a model whose Blender export or check keeps failing (review of PR #398)
SUFFIXES = {".fbx", ".glb"}


def submit(path):
    out = subprocess.run(["/usr/local/bin/worldforge-blender", "submit", str(path)], capture_output=True, text=True,
                         timeout=600)
    if out.returncode != 0:
        raise RuntimeError(out.stderr.strip()[-300:] or f"exit {out.returncode}")
    key = out.stdout.strip().splitlines()[-1]
    if len(key) != 64:
        raise RuntimeError("UNEXPECTED_SUBMIT_OUTPUT " + key[:80])
    return key


# The review refuses more than 25,000 triangles with ACCESSOR_COUNT_LIMIT and then fails every minute (2026-12-08).
MAX_TRIANGLES = 24000
# The Blender queue refuses sources whose images lie beside them ("Missing embedded image", 2026-12-13): the Unity FBX
# files reference their textures externally. So each model is imported once in headless Blender, its triangles are
# counted, and it is exported as one self-contained GLB (images embedded) that the queue receives instead.
PREPARE_SCRIPT = r'''
import bpy, sys
src, out = sys.argv[sys.argv.index("--") + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
(bpy.ops.import_scene.fbx if src.lower().endswith(".fbx") else bpy.ops.import_scene.gltf)(filepath=src)
total = 0
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles(); total += len(o.data.loop_triangles)
print("ARE_TRIANGLES", total)
for image in bpy.data.images:
    if image.source == "FILE" and not image.packed_file and not image.has_data:
        bpy.data.images.remove(image)  # a texture that is missing on disk is dropped instead of breaking the export
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False)
print("ARE_EXPORTED", out)
'''


# The review's own limits (software_gpu/integrations/aurion/offline_lod_worker.py): 25,000 vertices per POSITION
# accessor, 75,000 indices per index accessor, 8 MiB per GLB. The feeder keeps a margin below each.
MAX_VERTICES = 24000
MAX_INDICES = MAX_TRIANGLES * 3
MAX_GLB_BYTES = 7 * 1024 * 1024


def review_limits(glb):
    """Return why the review would refuse this GLB, or None. Reads only the GLB's JSON chunk."""
    data = Path(glb).read_bytes()
    if len(data) > MAX_GLB_BYTES:
        return f"GLB_BYTES {len(data)}"
    magic, _, _ = struct.unpack_from("<III", data, 0)
    length, kind = struct.unpack_from("<II", data, 12)
    if magic != 0x46546C67 or kind != 0x4E4F534A:
        return "GLB_HEADER_INVALID"
    doc = json.loads(data[20:20 + length])
    accessors = doc.get("accessors", [])
    # The review learns only from static geometry; rigged, animated, morphing or extension-bound models come back
    # "manual-review STATIC_GEOMETRY_REVIEW_REQUIRED" without samples (offline_lod_worker, worldforge mode).
    if (doc.get("animations") or doc.get("skins") or doc.get("extensionsRequired")
            or any(p.get("targets") for m in doc.get("meshes", []) for p in m.get("primitives", []))):
        return "STATIC_GEOMETRY_REQUIRED"
    for mesh in doc.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            position = accessors[primitive["attributes"]["POSITION"]]["count"]
            if position > MAX_VERTICES:
                return f"VERTICES {position}"
            if "indices" in primitive and accessors[primitive["indices"]]["count"] > MAX_INDICES:
                return f"INDICES {accessors[primitive['indices']]['count']}"
    return None


def prepare(path, workdir):
    """Return (self-contained GLB in workdir, triangle count) for one game model."""
    out = Path(workdir) / (path.stem + ".glb")
    run = subprocess.run(["nice", "-n", "15", "/usr/local/bin/blender", "-b", "-t", "1", "--python-expr", PREPARE_SCRIPT,
                          "--", str(path), str(out)], capture_output=True, text=True, timeout=900)
    count = None
    for line in run.stdout.splitlines():
        if line.startswith("ARE_TRIANGLES "):
            count = int(line.split()[1])
    if count is None:
        raise RuntimeError("TRIANGLE_COUNT_FAILED " + (run.stderr.strip()[-200:] or run.stdout.strip()[-200:]))
    if count <= MAX_TRIANGLES and not out.is_file():
        raise RuntimeError("GLB_EXPORT_FAILED " + (run.stderr.strip()[-200:] or run.stdout.strip()[-200:]))
    return out, count


def candidates():
    for root in ART_ROOTS:
        real_root = root.resolve()
        for dirpath, dirnames, filenames in os.walk(root, followlinks=False):
            dirnames.sort()
            for name in sorted(filenames):
                path = Path(dirpath) / name
                if path.suffix.lower() not in SUFFIXES or path.is_symlink() or not path.is_file():
                    continue
                if real_root not in path.resolve().parents:
                    continue
                if path.stat().st_size > MAX_BYTES:
                    continue
                yield path


def family(path):
    """Folder plus file name without suffix and trailing variant number: Grasbueschel_01__0013.glb -> .../Grasbueschel_01."""
    path = Path(path)
    return str(path.parent / re.sub(r"_{1,2}\d{3,}$", "", path.stem))


def digest(path):
    h = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def save(state):
    """Write the state to a temporary file beside it, then replace it atomically; a crash never truncates it."""
    STATE.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=STATE.name + ".", suffix=".tmp", dir=STATE.parent)
    try:
        with os.fdopen(fd, "w") as handle:
            handle.write(json.dumps(state, indent=1, sort_keys=True))
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp, STATE)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def run(limit=LIMIT):
    state = json.loads(STATE.read_text()) if STATE.is_file() else {"submitted": {}}
    done = state["submitted"]
    too_large = state.setdefault("too_large", {})
    quarantined = state.setdefault("quarantined", {})
    failures = state.setdefault("queue_failures", {})
    prepare_failures = state.setdefault("prepare_failures", {})
    for content, entry in list(done.items()):
        if (FAILED_JOBS / entry["job"]).is_dir():  # the Blender queue rejected it: retry, or quarantine after the limit
            del done[content]
            failures[content] = failures.get(content, 0) + 1
            if failures[content] >= MAX_QUEUE_FAILURES:
                quarantined[content] = {"path": entry["path"], "last_job": entry["job"]}
    report = {"submitted": [], "failed": [], "skipped": []}
    families = {}
    for entry in done.values():
        families[family(entry["path"])] = families.get(family(entry["path"]), 0) + 1
    for path in candidates():
        if len(report["submitted"]) >= limit:
            break
        if families.get(family(path), 0) >= MAX_PER_FAMILY:
            continue
        content = digest(path)
        if content in done or content in too_large or content in quarantined:
            continue
        with tempfile.TemporaryDirectory(prefix="are-feed-") as workdir:
            try:
                glb, count = prepare(path, workdir)
                refusal = f"TRIANGLES {count}" if count > MAX_TRIANGLES else review_limits(glb)
            except Exception as error:  # noqa: BLE001 - retried on later runs, quarantined after the bound
                prepare_failures[content] = prepare_failures.get(content, 0) + 1
                if prepare_failures[content] >= MAX_PREPARE_FAILURES:
                    quarantined[content] = {"path": str(path), "reason": f"PREPARE {type(error).__name__}: {error}"}
                report["failed"].append({"path": str(path), "error": f"{type(error).__name__}: {error}"})
                save(state)
                continue
            if refusal:
                too_large[content] = {"path": str(path), "triangles": count, "reason": refusal}
                report["skipped"].append({"path": str(path), "triangles": count, "reason": refusal})
                save(state)
                continue
            try:
                key = submit(glb)  # the queue copies the file, so the temporary GLB may go afterwards
            except Exception as error:  # noqa: BLE001 - a busy queue is transient: retried on the next run
                report["failed"].append({"path": str(path), "error": f"{type(error).__name__}: {error}"})
                continue
        done[content] = {"path": str(path), "job": key}
        families[family(path)] = families.get(family(path), 0) + 1
        prepare_failures.pop(content, None)
        report["submitted"].append(str(path))
        save(state)
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--limit", type=int, default=LIMIT)
    args = parser.parse_args(argv)
    report = run(limit=max(0, args.limit))
    print(json.dumps({"protocol": "are.learning-feed.v1", **report}, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
