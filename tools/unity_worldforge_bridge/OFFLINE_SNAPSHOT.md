# Offline Unity mesh snapshot analysis (ARE 1.2.89)

This is the explicit/manual snapshot adapter, **not** the older automatic
`--fbx` AssetPostprocessor prototype. It does not parse FBX binaries or execute
a program from Unity. Use the reviewed WorldForge Editor snapshot workflow
to export the imported static mesh (including child transforms). The store
package's native functionality does not require ARE, Python, a network,
or this adapter.

Install ARE separately under terms that permit your use; the ARE repository
is PolyForm Noncommercial. Separate written commercial permission is required
where applicable. No engine distribution or commercial right is granted here.

Run with an existing Python environment containing ARE 1.2.89 and dependencies:

    python worldforge_snapshot_analysis.py --mesh /absolute/input.json --output /absolute/new-analysis.json --cells 16

On Windows supply fully qualified paths. The destination directory must exist
and the destination must not exist, even as a symbolic link. Output publication
requires hard-link support on the same local filesystem; otherwise fails
without replacing an existing file. There is no network or data export.

## Input
Exact JSON keys: schema (`worldforge.unity-mesh.v1`), asset (FBX basename
including extension), assetPath (canonical Assets/.../<basename>.fbx),
assetGuid (32 lowercase hex), vertices (list of numeric XYZ triplets),
triangles (list of zero-based integer triplets). Limits: 16 MiB, 25,000
vertices and triangles each, finite coordinates ±1e9, cells 1–64. Mesh
must have nonzero spatial extent and valid indices. Degenerate triangles
are not silently removed.

## Output
`worldforge.fbx-analysis.v1` is analytical only: exact source snapshot SHA-256,
identity, pinned engine version, counts, bounds, affine ring hints, layer flags,
grid, occupied tiles, ring-fast-path hints, and automatic remap strategy.
Every source triangle is preserved exactly once, including deliberate duplicate
faces; per-tile vertex counts may overlap. The adapter verifies face reconstruction
from local engine indices. It does not optimize the FBX, change a prefab,
guarantee ring detection, render Unity, or demonstrate GPU/FPS acceleration.

Only import a report into the compatible WorldForge editor after validating its
snapshot identity and source digest. Keep snapshot reports separate from the
legacy FBX sidecar path. The prototype's prefab generator rejects reports with
`analyticalOnly: true` or a nonempty `sourceSha256`, even though the report
schema identifier is shared. Legacy sidecars omit both fields; their existing
validation remains unchanged. Do not feed this CLI to the prototype which invokes
`--fbx`; that older command contract is incompatible.

## Tests
In the installed and separately licensed ARE 1.2.89 environment:

    python -B tools/unity_worldforge_bridge/test_worldforge_snapshot_analysis.py

The tests use small constructed geometry, exercising the actual ARE engine
and negative validation. Unity-native import, actual store package and
rendering need their own tests.
