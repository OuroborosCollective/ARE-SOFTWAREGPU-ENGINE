# Reproducible GLB asset pipeline measurements

`software_gpu.benchmarks.benchmark_asset_pipeline` measures actual file import,
AREMDL encoding, a fresh native renderer process, and RGBA/depth readback. It uses
the existing [`model_probe`](../software_gpu/research/model_probe.py) implementation
and its [native model contract](native-model-benchmark.md). It neither adds a
production renderer nor changes simulation timing or rendering authority.

## Run a pinned file or an explicitly generated fixture

Run from the repository root with its Python dependencies and C++ compiler:

```bash
python -m software_gpu.benchmarks.benchmark_asset_pipeline \
  --asset /absolute/path/model.glb \
  --sha256 ACTUAL_LOWERCASE_SHA256 --asset-bytes ACTUAL_FILE_SIZE \
  --output /absolute/path/asset-report.json \
  --repeats 15 --pixels 64 --workers 2 --tile-size 32 --max-seconds 600
```

The digest and byte count are verified against actual file contents before and
after the run; `load_asset` also reads and verifies the file on every invocation.
Only `.glb` inputs up to the existing model import limit are accepted. A supplied
file is classified as `supplied_glb`, which by itself does not verify its origin,
licensing, representativeness, or independent replication.

For a small deterministic regression workload:

```bash
python -m software_gpu.benchmarks.benchmark_asset_pipeline \
  --generated-fixture --output /absolute/path/generated-report.json \
  --repeats 15 --pixels 32 --workers 2 --tile-size 16 --max-seconds 180
```

This writes and imports an actual one-triangle GLB fixture. Its report explicitly
uses `generated_glb_fixture` and `independent_asset_evidence: false`. It proves
the exercised import/render/readback boundary, not large-model capacity or
performance on externally produced models. No renderer, subprocess, file,
digest, or clock is replaced by a test double.

For geometry stress, `--grid-segments N` reuses the existing
[`make_grid_glb`](../software_gpu/tests/test_single_origin_glb_stress.py) generator:

```bash
python -m software_gpu.benchmarks.benchmark_asset_pipeline \
  --generated-fixture --grid-segments 120 \
  --output /absolute/path/grid-report.json \
  --repeats 15 --pixels 64 --workers 2 --tile-size 32 --max-seconds 600
```

The bound is 1–256 segments per axis; 120 yields 14,641 vertices and 28,800
nondegenerate indexed triangles. The segment count is recorded in `config`, and
the generator source file is included in `source_paths_sha256`. The resulting
GLB input and its actual rendered buffers are hashed like any supplied input.
It remains a generated fixture: increasing geometry does not create independent
asset evidence. The option is rejected without `--generated-fixture`.

Accepted options are 15–30 complete invocations, 2–512 pixels per side, 1–8
explicit native workers, and tile sizes 16–64. `--clip-index N --sample-time S`
selects one supported animation clip at a fixed deterministic time. All
invocations replay that same sample; this is not an animation playback sweep.
`--render-profile pbr` uses the existing PBR importer and perspective projection;
the default diagnostic profile uses the existing orthographic path. All existing
model-subset rejection gates remain active. FBX, external-buffer `.gltf`,
unsupported GLB features and implicit format conversion are outside this tool's
coverage.

## Exactly what the times mean

Each of the 15 or more invocations executes the real pipeline. Compilation runs
once before the trials and is recorded separately as `build_ms_excluded`.

| Report field | Measured boundary |
| --- | --- |
| `wall_ms.import` | File read, pinned identity check and `load_asset` parsing/materialization. |
| `wall_ms.encode` | Fixed-time scene preparation and `write_scene` AREMDL serialization. |
| `wall_ms.native_process_and_decode` | Fresh native process launch, scene construction, serial reference, three native warmups, one measured baseline/candidate pair, process output and Python decode. |
| `wall_ms.readback` | Materialize full returned frame, resolved RGBA and depth bytes, hash them and compare them byte for byte with the first invocation. |
| `wall_ms.checked_pipeline` | The sum of those four measured stages. |
| `wall_ms.release_gc` | Release per-invocation asset/result references and run explicit Python garbage collection. |
| `wall_ms.cycle_with_release` | Import start through reference release and garbage collection. |
| `native_receipt.baseline_total_ms` / `candidate_total_ms` | One warmed complete native frame, including geometry and raster/resolve work, after construction/reference and three warmups; no GLB import or process startup. |

**`checked_pipeline` is the latency of a checked benchmark invocation, not the
latency of rendering one frame from an asset.** The native reference, warmups and
A/B pair make a single-frame end-to-end speedup claim invalid. The report sets
`single_frame_end_to_end_latency: false` and `performance_promotion: false`.
Native frame measurements are not SIMD microbenchmarks, but also do not include
the entire asset-to-readback pipeline. This tool reports no automatic speedup.

The first invocation and all subsequent invocations remain available separately.
Each launches a fresh native process; the Python controller is reused. Filesystem
and OS page-cache state are **uncontrolled**. Identity verification reads the
input before timing, so even the first invocation cannot be called cold I/O.
This tool never evicts caches. A native warmup does not establish a warm/cold
classification for Python allocation or filesystem state.

The JSON retains every raw sample and gives count, median, p95, IQR, MAD, minimum
and maximum for wall stages and native geometry/render/frame times. Fifteen
samples are a reporting floor, not proof of statistical significance; shared-host
noise, CPU scheduling and frequency remain possible confounders. Compare pinned
revisions and identical inputs/configurations on a controlled machine before
claiming a performance improvement.

## Identity, repeatability and resource limits

The report includes the checkout identity, explicit Python/native source-file
SHA-256 values, compiled binary identity and compiler flags, exact input identity,
AREMDL request digest, output-buffer digests, environment metadata and every
native receipt. Sources, checkout identity, input and binary are checked for
changes during the run. All invocations must produce identical request bytes
and full frame/resolved/depth bytes. The native harness separately checks its
serial/baseline/candidate full-buffer parity. Digests describe actual bytes;
they do not stand in for the full-buffer comparison.

`parent_rss_before`, `parent_rss_after`, and per-invocation
`parent_rss_after_release` use the existing Linux current/cumulative-peak RSS
reader. They measure the Python parent only. They are not native child peak RSS,
stage-attributed peaks, allocation counts or proof that the allocator returned
memory to the OS. One reference output stays resident for subsequent comparison.

`--max-seconds` accepts 1–3600 seconds. The overall budget is checked between
bounded stages, and each native subprocess receives a hard timeout from the
remaining budget. The compiler retains its existing 120-second timeout. Python
import/encoding are not forcibly interrupted mid-call, so this is not a hard
host-wide runtime or memory sandbox. Large untrusted workloads should still run
under external process/container resource limits. A failed gate does not produce
a success receipt; JSON publication occurs atomically after completion, and the
output cannot replace the input file, including through a hard link.

## Regression command

```bash
python -m unittest software_gpu.tests.test_asset_pipeline_benchmark -v
```

The integration tests compile the actual renderer, perform 15 complete generated
GLB invocations each for the minimal and four-segment grid fixtures through the
command interface, verify full replay parity and
nonempty native raster writes, and checks output identity, timing boundaries and
the explicit evidence limits. Separate real-file cases reject malformed
identities, unsupported formats, destructive output aliases and nonempty work
directories. These are local generated-input regression results; independent
large-asset replication remains separate evidence.
