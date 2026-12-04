# Reproducible CPU rendering and asset stress evidence

This work measures the existing renderer and native model importer. Generated
fixtures exercise reproducible failure and load conditions. They do not establish
fidelity for arbitrary owner assets, new FBX/glTF support, hardware GPU performance,
or a reason to change a production scheduling policy.

## Measurement contracts

| Tool | Timed work | Explicit exclusions and limits |
|---|---|---|
| `benchmark_tile_workers` | Complete Python CPU draw, including preparation, binning, planning and shading | Framebuffer clear, asset import and display presentation excluded; configurations run in separate sequential sessions |
| `benchmark_asset_pipeline` | Actual GLB read/hash/import, AREMDL encoding, fresh native process, output decode and byte/hash readback | Invocation contains reference rendering, three warmups and a baseline/candidate pair; it is **not single-frame end-to-end latency**. Native warmed frame times are separate |
| `load_stress_benchmark` compute | Existing CPU GEMM kernel | Input generation, allocation and output checking excluded; calls/s and GFLOP/s are not frame rates |
| `load_stress_benchmark` graphics | Framebuffer clear plus a complete shaded CPU draw | Generated geometry, object construction, import, hashing and presentation excluded |

Each public benchmark requires at least 15 raw observations. Reports retain
source revision, source hashes and host/runtime configuration. Median, p95,
dispersion and actual output hashes permit inspection of a result without treating
its median as a universal speed claim. Host caches and shared-host scheduling are
uncontrolled. No code flushes caches or labels these measurements cold I/O. The Python draw
benchmarks reject a renderer with an attached learner, including an existing
default database. Set `ARE_LEARNING_DB=off` explicitly for fixed-policy runs;
the receipt confirms `learning_enabled=false` after checking the actual renderer.

## Tile, worker and batch stress

```bash
ARE_LEARNING_DB=off python -m software_gpu.benchmarks.benchmark_tile_workers \
  --output /tmp/are-evidence/tiles.json \
  --pixels 64 --workers 1 2 4 8 --tile-sizes 8 16 32 64 \
  --repeats 15 --max-seconds 600
```

The three seeded scenes distribute small triangles, produce broad overdraw, or
cluster geometry in one quadrant. Their 48 scene/worker/tile configurations each
run eight existing scalar, tiled, scan/batch ablation and batch-first modes.
Mode order rotates within each repeated draw round. Full RGBA8 and float32-depth
bytes must agree across modes and repeats; all three digests must agree across
worker/tile configurations for the same scene. Every measured draw is a complete
renderer invocation, even when only a few pixels are shaded.

Untimed production-binner counts expose candidate pairs per nonempty tile and
the existing round-robin task groups. These counts describe workload distribution;
they do not measure worker execution time, shaded samples, cache misses or false
sharing. Plan counters show whether a scene actually exercised batch shading.
The parent CLI enforces a process deadline and publishes its output atomically
only after the child completes. An insufficient sample count can be used by the
Python test API, but the report labels it insufficient and the CLI rejects it.

## Actual asset pipeline

```bash
python -m software_gpu.benchmarks.benchmark_asset_pipeline \
  --generated-fixture --grid-segments 120 \
  --output /tmp/are-evidence/asset.json \
  --pixels 64 --workers 4 --tile-size 32 --repeats 15
```

The existing grid generator creates a valid indexed GLB with 14,641 vertices and
28,800 triangles. Every trial reimports those bytes and executes the real C++
renderer. See [the asset pipeline contract](asset-pipeline-benchmark.md) for
SHA-pinned supplied inputs, animation sampling, memory semantics and deadlines.
The importer retains its existing admitted subset. In particular, these tools do
not add an FBX parser, a general external-resource glTF importer, multiple-primitive
admission or unsupported animation features.

## Legacy load benchmark correction

```bash
ARE_LEARNING_DB=off ARE_SOFTWAREGPU_OUTPUT_DIR=/tmp/are-evidence \
  python -m software_gpu.benchmarks.load_stress_benchmark
```

`are.cpu-load-stress.v2` replaces the historical mixed compute/graphics score.
Consumers of the previous report must migrate to `compute_stages` and
`graphics_stages`; the parameterless `main.py` entry point remains available.
GEMM matrices use a local fixed seed and preserve the global random stream.
Graphics outputs are compared in full on every replay, and the renderer shuts
down its worker pool on completion or failure.

The former sphere generator used `sin(phi)` for both X and Z, collapsing its
geometry into one plane. Independent sine/cosine coordinates restore a unit
sphere with three independent axes. Tests verify radius, rank, interior face area,
indices, deterministic bytes, exact longitude seam and exact pole closure.
UV-sphere polar bands intentionally retain two degenerate triangles per sector;
the report distinguishes these from nondegenerate interior geometry. Inputs are
bounded before vertex allocation.

## Receipt comparison and provenance

```bash
python tools/compare_surface_plan_receipts.py \
  --baseline /tmp/baseline.json --candidate /tmp/candidate.json \
  --repository /path/to/ARE-SOFTWAREGPU-ENGINE \
  --output /tmp/are-evidence/comparison.json
```

The CLI now requires a repository containing both named commits. It independently
reads their actual Git blobs with replacement objects disabled. Harness hashes
must agree with duplicate fields in the source map; all required source paths,
environment, scene parameters, tile size, measurement scope, and separate color
and depth hashes are checked. Python source LF/CRLF representations are accepted
explicitly. Historical v1 receipts imply the then-fixed tile size 32 and complete
CPU-draw scope.

The Python API can compare descriptions without a repository, but then reports
`source_provenance_verified=false`. Even successful Git verification authenticates
source contents, not who executed a benchmark. `execution_provenance_verified`,
`independent_replay_performed` and `causal_speedup_established` remain false.
Two sequential session medians alone cannot establish a causal revision speedup.

Input reads are capped at 16 MiB, duplicate JSON keys and nonfinite numbers are
rejected, and output cannot alias either input even through a hardlink. The output
is replaced atomically only after all checks pass. The real producer integration
test generates and compares two actual 15-repeat receipts in a clean temporary
Git repository; synthetic malformed receipts remain parser-only negative tests.

## Continuous integration

`render-stress-evidence.yml` executes the complete 48-cell matrix, 15 grid-pipeline
invocations and the separated load benchmark on the exact PR head. A separate
readback step verifies all reported source hashes against both Git objects and
working files, checks sample counts and buffer parity, and archives raw JSON plus
its checksum summary. The full Linux/Windows CPU regression suite remains the
correctness gate. Shared-runner timings are observations; no arbitrary latency
threshold or automatic scheduling promotion is attached to them.

Runtime observations and the final merge revision are recorded separately from
this protocol documentation. A clean receipt and a green workflow are distinct
evidence: inspect the artifact, its source SHA and the required checks together.
