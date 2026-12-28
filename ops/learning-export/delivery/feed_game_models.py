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
BLENDER_BIN = os.environ.get("ARE_BLENDER_BIN", "/usr/local/bin/blender")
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
bpy.ops.preferences.addon_enable(module="io_scene_gltf2")
(bpy.ops.import_scene.fbx if src.lower().endswith(".fbx") else bpy.ops.import_scene.gltf)(filepath=src)
scene = bpy.context.scene
scene.frame_set(scene.frame_start)
armatures = [o for o in scene.objects if o.type == "ARMATURE"]
meshes = [o for o in scene.objects if o.type == "MESH"]
has_armature_modifier = any(m.type == "ARMATURE" for o in meshes for m in o.modifiers)
has_morphs = any(o.data.shape_keys for o in meshes)
has_animation = any(o.animation_data for o in scene.objects)
geometry_baked = bool(armatures or has_armature_modifier or has_morphs or has_animation)
bake_mode = "rest_pose" if armatures or has_armature_modifier else "frame_basis"
if geometry_baked:
    for armature in armatures:
        armature.data.pose_position = "REST"
    scene.frame_set(scene.frame_start)
    for obj in list(scene.objects):
        shape_keys = getattr(getattr(obj, "data", None), "shape_keys", None)
        for datablock in (obj, getattr(obj, "data", None), shape_keys):
            if datablock is not None and datablock.animation_data:
                datablock.animation_data_clear()
        if obj.type == "MESH" and shape_keys:
            for key in shape_keys.key_blocks[1:]:
                key.value = 0.0
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in meshes:
        world = obj.matrix_world.copy()
        evaluated = obj.evaluated_get(depsgraph)
        baked = bpy.data.meshes.new_from_object(evaluated, preserve_all_data_layers=True, depsgraph=depsgraph)
        if baked is None:
            raise RuntimeError("REST_POSE_MESH_BAKE_FAILED " + obj.name)
        old_mesh = obj.data
        obj.data = baked
        for modifier in list(obj.modifiers):
            obj.modifiers.remove(modifier)
        obj.parent = None
        obj.matrix_world = world
        while obj.vertex_groups:
            obj.vertex_groups.remove(obj.vertex_groups[0])
        if old_mesh.users == 0:
            bpy.data.meshes.remove(old_mesh)
    for armature in armatures:
        bpy.data.objects.remove(armature, do_unlink=True)
    print("ARE_STATIC_GEOMETRY_BAKED", bake_mode)
total = 0
for o in bpy.context.scene.objects:
    if o.type == "MESH":
        o.data.calc_loop_triangles(); total += len(o.data.loop_triangles)
print("ARE_TRIANGLES", total)
if total <= 0:
    raise RuntimeError("EMPTY_GEOMETRY")
for image in bpy.data.images:
    if image.source == "FILE" and not image.packed_file and not image.has_data:
        bpy.data.images.remove(image)  # a texture that is missing on disk is dropped instead of breaking the export

bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False, export_animations=False)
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
    vertices = 0
    for mesh in doc.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            position = accessors[primitive["attributes"]["POSITION"]]["count"]
            vertices += position  # the review sums every primitive of the model (MESH_TOO_LARGE)
            if position > MAX_VERTICES or vertices > MAX_VERTICES:
                return f"VERTICES {max(position, vertices)}"
            if "indices" in primitive and accessors[primitive["indices"]]["count"] > MAX_INDICES:
                return f"INDICES {accessors[primitive['indices']]['count']}"
    return None


# Owner 2026-12-17 (option 1): an oversized model is fed as a reduced learning copy instead of being skipped. Headless
# Blender welds coincident points, collapses the mesh to the target and scales textures above 1024 px down; the game
# keeps its own model. Two targets are tried; a copy that still does not fit is remembered and not tried again.
SHRINK_TARGETS = (20000, 12000)
SHRINKABLE = ("TRIANGLES", "VERTICES", "INDICES", "GLB_BYTES")
SHRINK_SCRIPT = r'''
import bpy, sys
src, out, target = sys.argv[sys.argv.index("--") + 1:][:3]
target = int(target)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
def plain(o):
    # The review reads only points and faces: the learning copy is plain, smooth geometry, so the exporter shares every
    # point (UV seams and flat faces would split 11,640 triangles into 34,000 points).
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    for name in [a.name for a in o.data.attributes if a.name == "custom_normal"]: o.data.attributes.remove(o.data.attributes[name])
    o.data.materials.clear()
    o.data.shade_smooth()
for o in meshes:
    plain(o)
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.0001); bpy.ops.object.mode_set(mode="OBJECT")
for image in list(bpy.data.images): bpy.data.images.remove(image)
def total():
    n = 0
    for o in meshes:
        o.data.calc_loop_triangles(); n += len(o.data.loop_triangles)
    return n
def decimate(passes):
    for _ in range(passes):
        count = total()
        if count <= target: return
        for o in meshes:
            mod = o.modifiers.new("ARE_LEARNING_COPY", "DECIMATE"); mod.ratio = max(0.01, target / count * 0.97)
            bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
decimate(3)
if total() > target:
    # Meshy's welded meshes are knotted (31,200 faces on 9,908 points for the mausoleum): the collapse refuses almost every
    # edge. The review reads only points and faces, so the learning copy is rebuilt as a clean voxel surface and collapsed.
    for o in meshes:
        size = max(o.dimensions) or 1.0
        mod = o.modifiers.new("ARE_LEARNING_VOXELS", "REMESH"); mod.mode = "VOXEL"; mod.voxel_size = size / 160
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)
        plain(o)
    decimate(4)
for image in bpy.data.images:
    if image.size[0] > 1024 or image.size[1] > 1024:
        scale = 1024 / max(image.size[0], image.size[1])
        image.scale(max(1, int(image.size[0] * scale)), max(1, int(image.size[1] * scale)))
print("ARE_TRIANGLES", total())
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=False)
print("ARE_EXPORTED", out)
'''


def shrink(glb, workdir, target):
    """Return (reduced self-contained GLB in workdir, triangle count) for an oversized learning copy."""
    out = Path(workdir) / (Path(glb).stem + f".learn{target}.glb")
    run = subprocess.run(["nice", "-n", "15", "/usr/local/bin/blender", "-b", "-t", "1", "--python-expr", SHRINK_SCRIPT,
                          "--", str(glb), str(out), str(target)], capture_output=True, text=True, timeout=1800)
    count = None
    for line in run.stdout.splitlines():
        if line.startswith("ARE_TRIANGLES "):
            count = int(line.split()[1])
    if count is None or not out.is_file():
        raise RuntimeError("SHRINK_FAILED " + (run.stderr.strip()[-200:] or run.stdout.strip()[-200:]))
    return out, count


def prepare(path, workdir):
    """Return (self-contained GLB, triangle count, static-bake metadata) for one game model."""
    out = Path(workdir) / (path.stem + ".glb")
    run = subprocess.run(["nice", "-n", "15", BLENDER_BIN, "-b", "-t", "1", "--python-expr", PREPARE_SCRIPT,
                          "--", str(path), str(out)], capture_output=True, text=True, timeout=900)
    count = None
    bake_mode = None
    for line in run.stdout.splitlines():
        if line.startswith("ARE_TRIANGLES "):
            count = int(line.split()[1])
        elif line.startswith("ARE_STATIC_GEOMETRY_BAKED "):
            bake_mode = line.split(maxsplit=1)[1]
    if count is None:
        raise RuntimeError("TRIANGLE_COUNT_FAILED " + (run.stderr.strip()[-200:] or run.stdout.strip()[-200:]))
    if not out.is_file():
        raise RuntimeError("GLB_EXPORT_FAILED " + (run.stderr.strip()[-200:] or run.stdout.strip()[-200:]))
    metadata = {}
    if bake_mode:
        suffix = ".rest-pose.glb" if bake_mode == "rest_pose" else ".static-bake.glb"
        baked_out = Path(workdir) / (path.stem + suffix)
        out.replace(baked_out)
        out = baked_out
        metadata.update({"static_geometry_baked": True, "bake_mode": bake_mode})
    return out, count, metadata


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
        if content in too_large and too_large[content].get("reason", "").startswith(SHRINKABLE) and "shrink" not in too_large[content]:
            del too_large[content]  # skipped before the learning copy existed: tried once more
        if content in done or content in too_large or content in quarantined:
            continue
        with tempfile.TemporaryDirectory(prefix="are-feed-") as workdir:
            try:
                prepared = prepare(path, workdir)
                glb, count = prepared[:2]
                preparation = prepared[2] if len(prepared) > 2 else {}
                refusal = f"TRIANGLES {count}" if count > MAX_TRIANGLES else review_limits(glb)
            except Exception as error:  # noqa: BLE001 - retried on later runs, quarantined after the bound
                prepare_failures[content] = prepare_failures.get(content, 0) + 1
                if prepare_failures[content] >= MAX_PREPARE_FAILURES:
                    quarantined[content] = {"path": str(path), "reason": f"PREPARE {type(error).__name__}: {error}"}
                report["failed"].append({"path": str(path), "error": f"{type(error).__name__}: {error}"})
                save(state)
                continue
            reduced_from = None
            if refusal and refusal.startswith(SHRINKABLE):
                original, original_refusal = count, refusal
                try:
                    for target in SHRINK_TARGETS:
                        glb, count = shrink(glb, workdir, target)
                        refusal = f"TRIANGLES {count}" if count > MAX_TRIANGLES else review_limits(glb)
                        if not refusal:
                            reduced_from = original
                            break
                except Exception as error:  # noqa: BLE001 - remembered like a refusal; not retried every day
                    refusal = f"SHRINK {type(error).__name__}: {error}"[:200]
                if refusal:
                    too_large[content] = {"path": str(path), "triangles": original, "reason": original_refusal,
                                          "shrink": refusal, **preparation}
                    report["skipped"].append({"path": str(path), "triangles": original, "reason": original_refusal, "shrink": refusal})
                    save(state)
                    continue
            if refusal:
                too_large[content] = {"path": str(path), "triangles": count, "reason": refusal, **preparation}
                report["skipped"].append({"path": str(path), "triangles": count, "reason": refusal})
                save(state)
                continue
            try:
                key = submit(glb)  # the queue copies the file, so the temporary GLB may go afterwards
            except Exception as error:  # noqa: BLE001 - a busy queue is transient: retried on the next run
                report["failed"].append({"path": str(path), "error": f"{type(error).__name__}: {error}"})
                continue
        done[content] = {"path": str(path), "job": key, **preparation}
        if reduced_from is not None:
            done[content]["reduced_from"] = reduced_from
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
