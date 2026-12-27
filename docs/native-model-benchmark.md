# Native original-model benchmark

See [reference arena and frame-timing handoff](reference-arena-handoff-20261012.md)
for the animated/static arena cases, per-frame phase/worker-work profiles, and
hash-bound before/after evidence from the Three.js visual reference and native paths.

See [evidence recovery](model-evidence-recovery.md) for which historical artifacts
survived workspace maintenance and how the fresh original-model run is identified.

This is an opt-in research executable, not a general glTF engine or a replacement
graphics driver. It extends the native work-room experiment with original indexed
meshes and skeletal animation. The public legacy wire still admits at most 64
triangles. `AREMDL01` retains the orthographic model profile; `AREMDL02` opts into
an explicit camera, perspective projection and homogeneous clipping. The legacy
`ARERIN01` profile remains unchanged.

## Execution and scope

`model_probe.py` verifies each supplied GLB's SHA-256 and parses an admitted subset
offline. It writes one typed input, then launches C++17. C++ samples the animation,
builds joint transforms, applies all exported weights, transforms/project vertices,
lights every original triangle, updates geometry, rasterizes, resolves 4x MSAA and
applies the existing FXAA operation. There is no Python callback in this loop.

Each work room carries a real stage operation and dependencies. The four existing
operation tags remain render, raster, MSAA and AA. Model preview colors identify
objects and diagnostic lighting; they do not visualize scheduler activity.

The admitted subset is one indexed triangle primitive and one mesh instance per
GLB, opaque double-sided geometry, optional one skin with four/eight/twelve
influences, affine static nodes, and STEP/LINEAR translation/rotation/scale clips.
The native process normalizes valid weight sums within 0.001 of one. Rotations use
normalized quaternions and shortest-arc interpolation. It clamps each animation
channel to its own key range. Every tested original triangle is submitted, without
sampling or LOD. Static models remain static. A multi-model scene combines chosen
clips and fixed placements; it has no gameplay, physics, attacks or hit detection.

`AREMDL01` uses an orthographic camera fitted once over the declared sampled
timestamps. `AREMDL02` uses a fixed, serialized look-at camera and vertical FOV;
the same frame-wide scene normalization is applied before view/projection. Its
native geometry path clips in homogeneous OpenGL clip space against left/right,
bottom/top and near/far planes, then fan-triangulates the surviving polygon before
worker dispatch. Perspective clipping can change or eliminate primitives per
frame, so model-profile baseline and Bio buffers resize/update before dispatch;
legacy buffers and admission remain unchanged. Materials still use per-face
diagnostic lighting. Embedded textures, PBR, transparency, shadows and original
normal maps are not evaluated. No graphics API or hardware GPU is submitted to.

## Comparison

Both timed paths use the same geometry and the same scalar sample/depth/resolve/AA
operations. The baseline uses the global four-stage Pipeline; the candidate uses
the four combined bio-inspired scheduling mechanisms from PR 39. The baseline
shares the explicitly expanded model admission. It is **not** a claim that the
historical 64-triangle executable could load these models.

Each case uses 256x256 pixels, 32-pixel tiles, four requested workers, three warmups
and 15 alternating baseline/candidate pairs. Every timed pair must match final
RGBA, pre-AA resolved RGBA and float32 depth exactly. The first frame additionally
matches a one-worker reference. Independent NumPy pose checks use a different
quaternion/vector and matrix-blending implementation. Wolfram supplies an exact
twelve-weight example, rather than performance estimates.

`total_ms` includes skinning, projection, triangle lighting, geometry validation
and copy, and the entire native render path. `geometry_ms` is the initial geometry
portion; `render_ms` is the remaining portion. Cold GLB load, typed input, camera
fit/construction, reference/warmups, parity comparisons, frame copies for output,
and serialization are excluded and identified separately. `cpu_ms` uses
`std::clock`; reported process CPU measurements here are from Linux. Windows C
runtime clock semantics must not be interpreted as equivalent process CPU usage.
This harness does not measure power, temperatures, present latency or game FPS.

Times from one shared host characterize these workloads, not arbitrary gaming
hardware. Paired ratios and raw observations are retained. Many sampled poses
change workload over time; the temporal sample distribution is not a confidence
interval from repeated identical frames.

## Reproduce

Keep the supplied original GLBs together in a local directory. The repository
contains the owner-approved original-file metadata manifest at
`evidence/original-model-manifest-v1.json`: filenames, SHA-256 checksums, sizes
and animation metadata. The original GLB binaries are not included. The
generated-fixture unit tests do not require the originals. With Python/NumPy
for offline preparation and a C++17 compiler installed:

```sh
python tools/benchmark_models.py --assets /path/to/originals --output-dir /path/to/evidence --phase all --repeats 15 --seconds 1800
python tools/benchmark_models.py --assets /path/to/originals --output-dir /path/to/perspective-evidence --phase bench --projection perspective --cases animated4,static2,arena6 --repeats 15 --seconds 1800
python -m unittest software_gpu.tests.test_model_probe -v
python -m unittest software_gpu.tests.test_model_projection -v
```

The executable reads bounded little-endian binary protocols: `AREMDL01` for the
unchanged orthographic model input and `AREMDL02` for the camera-bearing
perspective model input. It rejects invalid camera bases/ranges, counts, graphs,
matrices, weights, indices, times and trailing bytes, and only supports
little-endian hosts. Both model profiles admit at most 6.1 million
vertices, 8 million triangles, 12 instances and 60 sampled times, plus independent
tile-reference/key/input-byte budgets. Clipped output is capped by the same
8-million-triangle renderer budget; empty visible frames are valid in model mode.
These are rejection limits, not memory availability guarantees. Existing raster
numeric contracts remain unchanged.

The benchmark records source and binary SHA-256, original-file hashes before and
after, typed-input hashes, response/frame hashes, raw timings and environment.
Original-model runs require the original assets; CI runs a tiny real generated
GLB, independent math checks and the actual native executable.

## Versioned animated-model evidence

Each measured case also carries `evidence_receipt` with schema
`are.animated-model-benchmark-receipt.v1`. The original report protocol remains
`are.original-model-benchmark.v1` so existing report readers can continue to read
historical files. The canonical receipt binds the repository revision and source
hash map, native build source and binary hashes, pipeline hash, original asset
manifest and per-asset hashes, typed request hash, and a canonical pose-input hash.
Its workload records resolution, tile size, workers, model/vertex/triangle/material/
texture counts, projection, render profile, policy, timestamps, warmups, repeats,
measurement order and the explicit non-use of a seed.

Baseline and candidate raw timing samples are retained for total, geometry, render,
CPU and every per-frame stage, including `triangle_prepare_ms`; each series carries
median, linearly interpolated p95 and maximum recomputed by the validator. Per-frame
evidence contains baseline/candidate RGBA, resolved-RGBA and float32-Depth hashes,
full-buffer parity and the actual `sample_writes`, `shaded_samples` and
`texture_sample_calls` counters. `sample_writes` counts depth-passing 4x MSAA
samples; `shaded_samples` counts the PBR shade-function invocations; and
`texture_sample_calls` counts valid material texture-binding lookups that invoke
gradient sampling, not individual texel, bilinear-tap or mip fetches. These are
runtime counters, not estimates from asset metadata.

`software_gpu.research.model_receipts` is the single schema/validator used by the
benchmark producer and `software_gpu.research.model_learning_import`. The importer
is read-only and returns normalized observations; it does not update the runtime
SQLite learner. It rejects legacy reports that lack the canonical case receipt
with `MODEL_RECEIPT_SCHEMA_VERSION_MISSING`, and rejects unknown versions with an
explicit unsupported-version error. Missing hashes, mismatched frame hashes,
missing parity, inconsistent counters, altered statistics or changed pipeline
bindings fail closed. Native CPU execution is marked separately from Vulkan
command-buffer and ICD states; this benchmark reports Vulkan as not exercised/not
probed and makes no hardware-GPU claim.

## Research connection

The glTF skin transform follows the official [Khronos skinning tutorial](https://github.com/KhronosGroup/glTF-Tutorials/blob/main/gltfTutorial/gltfTutorial_020_Skins.md):
global joint transform times inverse bind, with mesh-node transformation cancelling
in the resulting world-space skinned position.

[Pan 2025, arXiv:2505.06703](https://arxiv.org/abs/2505.06703) studies parallel
hierarchical skeletal updates on DirectX 12 / RTX 3080. This motivates a possible
future hierarchy scheduling experiment. Its GPU results are not transferred into
our CPU speedup numbers. The current bounded skeleton traversal is native CPU
code; no GPU hierarchy-scan algorithm is claimed implemented here.
