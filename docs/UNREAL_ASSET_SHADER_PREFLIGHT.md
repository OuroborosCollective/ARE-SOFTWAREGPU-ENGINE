# Unreal Engine asset/shader preflight

`tools.unreal_asset_probe.py` provides an opt-in, offline and read-only recognizer for Unreal Engine artifacts. It creates the deterministic receipt protocol `are.unreal-preflight.v1`, with additive `analysis_version=2` metadata. Existing receipt fields remain available.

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
- `.umap`: level package; the same supported loose legacy package tag is required.
- `.pak`: Pak container.
- `.utoc` / `.ucas`: IoStore metadata/container.
- `.usf`: Unreal shader source.
- `.ush`: Unreal shader include.
- `.ushaderbytecode` / `.shaderbytecode`: opaque compiled shader bytecode.
- `.ushaderprecache`: opaque shader precaching data.

All recognized files are recorded with relative path, byte size and SHA-256. The walk rejects more than 10,000 files, recognized files over 2 GiB, or more than 8 GiB total; hashes are streamed, and shader-source contents are retained only up to the separate 16 MiB source limit. Include metadata is bounded to 8,192 directives per source and 65,536 per receipt. Exceeding either limit rejects the probe rather than silently truncating dependencies.

Each file states its `recognition_basis`: `extension-only`, `extension+legacy-package-tag`, or `extension+lexical-source`. A matching four-byte package tag does not validate the full package, its engine version, export table or payload. Cooked package variants, Pak/IoStore contents and shader bytecode remain unparsed.

## Lexical shader recognition

Version 2 distinguishes comments, string literals and source tokens. A commented-out include or an `/Engine/` string value cannot invent an include dependency. Directives are recognized as complete tokens: `# include` is supported and `#include_not` is not counted as `#include`. Backslash-newline continuations are handled before recognizing comments/directives, while reported positions refer to the physical source line where the directive begins. Block-comment newlines preserve the surrounding directive context: a following include-like token in a macro replacement cannot become a new dependency.

The source gate accepts recognized preprocessor directives or HLSL function syntax, so a function-based source no longer needs an unrelated `#` line merely to be inspected. This remains a lexical recognition gate. It does not establish that the source is syntactically complete or accepted by an HLSL compiler.

Function candidates include identifier return types such as a user-defined
structure. Control-flow keywords do not become return types merely because
they precede a function call or an `if` statement. The operands of `#error`
and DXC's `#warning` are raw diagnostic text through the logical line end;
apostrophes, unmatched quotes and comment-like text there neither create
dependencies nor consume the next directive. Ordinary code and other
directives retain their literal/comment validation. Recognizing a diagnostic
directive does not evaluate whether it is active or whether compilation would
succeed.

A regression checks that a function-shaped prefix followed by 200,000 spaces
and a non-function token terminates within a five-second CLI deadline. This
guards a reproduced regex-backtracking defect; it is not a throughput or
frame-rendering benchmark. Receipt files use explicit LF newlines on both
Linux and Windows.

`source.analysis_mode` is `lexical-unpreprocessed`. The legacy `markers.hlsl_entrypoint` field remains a syntax candidate for compatibility; `hlsl_entrypoint_semantics` explicitly says `syntax-candidate-not-compiled-or-bound`. A function-shaped declaration alone does not establish a registered Unreal shader entry point.

Every syntactic include is recorded in `source.includes` with:

- `line`: the original physical line, starting at 1;
- `operand`: directive operand after line splicing and removal of surrounding comments/whitespace;
- `kind`: `quoted`, `angle`, or `macro`;
- `path`: literal text, or `null` for an unresolved macro operand;
- `path_class`: `relative`, `virtual`, or `unresolved`;
- `resolution: not_attempted` and `conditional_evaluation: false`.

Includes inside conditional branches are preserved as syntax. The probe does not evaluate `#if`, expand macros, follow `../` paths, open included files, apply Unreal's virtual-directory mappings or infer material bindings. Thus `#if 0` does not become an assertion that the listed include is active. The source-file digest binds these observations to the original bytes.

## Asset name hints

Filename-token hints such as `SkeletalMesh`, `MaterialInstance`, `Texture2D` and `AnimSequence` remain available. The following Epic naming prefixes are also recognized at the start of the filename:

| Prefix | Hint |
| --- | --- |
| `SM_` | Static mesh |
| `SK_` | Skeletal mesh |
| `SKEL_` | Skeleton |
| `M_` | Material |
| `MI_` | Material instance |
| `T_` | Texture |
| `AS_` | Animation sequence |
| `BP_` | Blueprint |

`logical_type_hints_basis=filename-heuristic` makes their origin explicit. Names do not establish UObject classes, resource ownership, texture slots or relationships between packages.

## Contract boundary

The probe does **not**:

- parse UAsset export tables or UObject properties;
- decode Pak/IoStore containers;
- compile, execute or translate Unreal shader code;
- import Unreal assets into the GLB2/AREMDL03 renderer;
- claim material, mesh, animation or shader semantic equivalence;
- add a second renderer or asset authority.

`renderer_admission`, `shader_compilation` and `package_parsing` are therefore always `false` in this version. Files with unrecognized extensions are listed in `ignored_files`; malformed recognized artifacts, scan errors, symlinks and budget violations fail closed. The receipt contains no wall-clock data and is stable for unchanged bytes and paths.

A future importer must be a separately versioned contract with explicit engine/package-version support, export-table parsing, resource budgets, shader translation semantics, material mapping, negative fixtures, and full RGBA/depth evidence before it can feed ARE rendering.

## Material parity test boundary

`software_gpu/tests/test_model_material.py` uses a synthetic `.uasset`/`.usf` directory to check artifact recognition, and separately compares a declared material-input fixture (base color, metallic, roughness and normal-map inputs) against the independent Cook-Torrance oracle. This proves numerical parity for that declared input subset only; it does not establish that the synthetic package or shader bytes encode or bind to those material parameters. It does not prove Unreal shader compilation, Unreal bytecode execution, or semantic equivalence of an arbitrary Unreal material graph.

## Original-source and actual CLI evidence

The checked-in reference contains the unchanged bytes of `PixelShader.usf` from
[Temaran/UnrealEngineShaderPluginDemo at `6eb1f092`](https://github.com/Temaran/UnrealEngineShaderPluginDemo/blob/6eb1f092c05ec593dccb83f9b110fb1abaf754bb/Plugins/TemaranShaderTutorial/Shaders/Private/PixelShader.usf).
It contains vertex- and pixel-function source in one file. Its original MIT
license is included alongside a manifest containing the immutable upstream
revision, original Git blob ID, byte count and SHA-256. The separately
ShaderToy-attributed compute example is not part of this reference corpus.
The shader bytes are stored losslessly as base64 and decoded before the CLI
run. This preserves the upstream file's original trailing whitespace while
keeping the repository's existing whitespace checks enabled. The decoded
original source is included in the verification artifact.

```bash
python -m unittest software_gpu.tests.test_unreal_asset_probe software_gpu.tests.test_unreal_source_reference -v
python -m tools.verify_unreal_preflight --output /temporary/new-unreal-evidence
```

The verifier checks both original upstream Git blob IDs, invokes the actual
CLI twice on the original shader, compares complete deterministic receipts,
and checks that all input bytes remain unchanged. Two further CLI processes
must reject a generated comment-only source and an invalid map package. These
negative files are explicitly generated fixtures, not original Unreal assets.
The report binds the probe, verifier, source and manifest by SHA-256; changes
during the run are rejected. An optimized Python interpreter cannot disable
the assertions and still emit a successful evidence report.

The dedicated Actions workflow runs this evidence on the actual PR head,
compares source hashes with original Git blobs and preserves the receipts as
an artifact. This proves offline recognition of a pinned published source;
Unreal compilation, package import, material extraction and rendering remain
separate, unperformed checks. No FPS or throughput improvement is claimed.

Local verification on 4 December 2026 passed 42 focused probe, original-source
and existing material tests. The four-process CLI evidence produced identical
reference receipts with SHA-256
`d3047d0e71afcebd8932bde9fb89948b8207512ef5b15b284fed960d63f671bf`.
The probe source was bound to SHA-256
`09bef3719ce7f54491b1dca3331dc844b4819e97421e85659e287fe4a9ac48c9`.
The baseline failures were reproduced against `b3d4e91`; the previously
existing 14 probe tests remained successful on that baseline. Additional
RED/GREEN runs against `4a3ff93` reproduced structure-return and raw-diagnostic
failures while ordinary-literal and control-flow controls stayed successful. Head CI and
the independent VPS run remain separately recorded evidence.

## Primary interface references

- [Microsoft: HLSL directives, whitespace and line continuation](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl-appendix-preprocessor)
- [Microsoft: function syntax and structure return types](https://learn.microsoft.com/en-us/windows/win32/direct3dhlsl/dx-graphics-hlsl-function-syntax)
- [Microsoft DXC: raw diagnostic directives, pinned source](https://github.com/microsoft/DirectXShaderCompiler/blob/4488d1caffcd10dc9400378a2552317b00122632/tools/clang/lib/Lex/PPDirectives.cpp)
- [Epic: USF/USH sources and relative/virtual include paths](https://dev.epicgames.com/documentation/unreal-engine/overview-of-shaders-in-plugins-unreal-engine?lang=en-US)
- [Epic: package summary and package tag](https://dev.epicgames.com/documentation/unreal-engine/API/Runtime/CoreUObject/FPackageFileSummary?application_version=5.8)
- [Epic: recommended asset-name prefixes](https://dev.epicgames.com/documentation/unreal-engine/recommended-asset-naming-conventions-in-unreal-engine-projects)
