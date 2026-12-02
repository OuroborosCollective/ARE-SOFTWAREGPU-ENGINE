# Unreal Engine asset/shader preflight

`tools.unreal_asset_probe.py` provides an opt-in, offline and read-only recognizer for Unreal Engine artifacts. It creates the deterministic receipt protocol `are.unreal-preflight.v1`.

## Usage

```bash
python -m tools.unreal_asset_probe /path/to/unreal-export \
  --output /tmp/unreal-preflight.json
```

The receipt destination must resolve outside the scanned input tree and must not be a hardlink alias of any input file; the CLI rejects unsafe destinations.

The probe recognizes these artifact classes by extension:

- `.uasset`: Unreal package; the known Unreal package magic is required.
- `.uexp`: export data sidecar.
- `.ubulk`: bulk data sidecar.
- `.umap`: level package.
- `.pak`: Pak container.
- `.utoc` / `.ucas`: IoStore metadata/container.
- `.usf`: Unreal shader source.
- `.ush`: Unreal shader include.
- `.ushaderbytecode` / `.shaderbytecode`: opaque compiled shader bytecode.
- `.ushaderprecache`: opaque shader precaching data.

All recognized files are recorded with relative path, byte size and SHA-256. The walk rejects more than 10,000 files, recognized files over 2 GiB, or more than 8 GiB total; hashes are streamed, and shader-source contents are retained only up to the separate 16 MiB source limit. Shader source is checked for strict UTF-8 and minimal Unreal/HLSL preprocessor markers. Filename-based logical asset hints such as `SkeletalMesh`, `MaterialInstance`, `Texture2D` and `AnimSequence` are explicitly hints, not parsed package truth.

## Contract boundary

The probe does **not**:

- parse UAsset export tables or UObject properties;
- decode Pak/IoStore containers;
- compile, execute or translate Unreal shader code;
- import Unreal assets into the GLB2/AREMDL03 renderer;
- claim material, mesh, animation or shader semantic equivalence;
- add a second renderer or asset authority.

`renderer_admission`, `shader_compilation` and `package_parsing` are therefore always `false` in this version. Unsupported, malformed or symlinked inputs fail closed. The receipt contains no wall-clock data and is stable for unchanged bytes and paths.

A future importer must be a separately versioned contract with explicit engine/package-version support, export-table parsing, resource budgets, shader translation semantics, material mapping, negative fixtures, and full RGBA/depth evidence before it can feed ARE rendering.

## Material parity test boundary

`software_gpu/tests/test_model_material.py` now carries an explicit Unreal material fixture containing base color, metallic, roughness and normal-map inputs. The test binds the fixture to recognized `.uasset`/`.usf` provenance and compares the resulting ARE native PBR calculation with the independent Cook-Torrance oracle. This proves numerical parity for the declared material-input subset only. It does not prove Unreal shader compilation, Unreal bytecode execution, or semantic equivalence of an arbitrary Unreal material graph.
