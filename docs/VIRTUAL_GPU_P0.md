# ARE Virtual GPU launcher (experimental CPU Vulkan)

The existing Linux weighted Vulkan 1.0 ICD is a bounded CPU graphics device,
not NVIDIA hardware. This opt-in launcher selects that locally built ICD for
one child process; it never installs a system driver or modifies the parent
shell, NVIDIA identification, application API capabilities or game authority.
Only use a trusted local build, Python environment and application. Manifest
layout and loader observation are not signatures or a security sandbox.

```sh
python -m software_gpu.drivers.build_weighted_icd build/are-icd
python -m software_gpu.drivers.virtual_gpu --bundle build/are-icd
python -m software_gpu.drivers.virtual_gpu --bundle build/are-icd -- my-app
python -m software_gpu.drivers.virtual_gpu --bundle build/are-icd --learning-db /tmp/are-weights.sqlite3 -- my-app
python -m software_gpu.drivers.virtual_gpu --bundle build/are-icd --learning-db /tmp/are-weights.sqlite3 --apply-only -- my-app
```

Without a database, the reference path is fixed. Train uses the existing
LocalLearner with byte parity and packet/implementation/host-bound scopes.
Apply-only uses a preexisting recognized database without updating it. The
optional `--receipts` path must be new and distinct from the database. A
preflight runs the real `vulkaninfo --summary` with learning disabled and
requires the sole device to report the ARE CPU identity and exact ICD path.
Preflight is not a render proof; unsupported features may fail in the child.
After preflight the launcher replaces itself with the application, preserving
normal exit codes and actual signal termination (e.g. SIGTERM is signal 15,
or shell status 143). No general Vulkan, CUDA, OpenGL,
Unity, Blender, Firefox or physical NVIDIA compatibility is claimed.

CI first runs the existing real weighted-ICD verification, then launches its
independent native probe through this entry point: one fixed render, four
paired training renders and one apply-only render, plus a rejected unsupported
shader. It also checks ordinary process exit codes and actual signal termination
after real loader preflight. Both attachments must match the independent baseline bytes; the actual
SQLite model decides the apply-only route, and its bytes and rows must remain
unchanged. No required speedup: four pairs are learning calibration, not a
benchmark ranking. The prior direct-ICD evidence remains separately preserved.
