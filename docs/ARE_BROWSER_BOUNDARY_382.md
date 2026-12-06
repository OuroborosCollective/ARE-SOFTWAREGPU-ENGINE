# Issue #382 Architecture Decision: Native Gecko Integration Boundary & API Compatibility Contract

**Parent Epic:** [#380](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/issues/380)  
**Target Gate:** [#382](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/issues/382) (`P0`)  
**Repository Baseline Inspected:** `main` (`ebab919b97519d2a0e144fd3a086de5fadb35228`, after `#381`)  
**Scope Status:** Source-backed architecture and capability-gap specification derived from this repository. Upstream Mozilla Gecko source pinning/tracing, Android modified-Gecko compilation (`#383`), and physical Galaxy Tab A9 execution (`#388`) remain **open external gates** (cannot be executed in a Linux web container).

---

## 1. Decision Summary

1. **Initial Website Graphics Route (`#384` / `#385` / `#386`):** Select an **in-process C++17 ARE backend bound to modified Gecko's WebGL native provider boundary** (`dom/canvas/WebGLContext` via an ANGLE/GLES-compatible software provider or dedicated native `GLContext` surface), backed by extensions to canonical owners (`native/raster/core.hpp`, `native/raster/driver_adapter.hpp`, and `native/vulkan/resource_queue.hpp` in `are::vulkan::predevice::ResourceQueue`), **without** Python/CFFI in the Android runtime path and **without** modifying system Android GPU drivers.
2. **Deferred WebGPU Route (`#387`):** Keep `navigator.gpu` (`gfx/wgpu_bindings/src/server.rs`) on a separate phase after the initial WebGL milestone (`#386`), targeting WGSL lowering and general compute dispatch once resource, descriptor, and shader translation contracts (`#384`/`#385`) exist in portable C++17.
3. **Explicitly Rejected Routes for Ordinary Website Graphics:**
   - **Vulkan Loader / Zink ICD on Android (`weighted_icd.py`):** Rejected as the initial WebGL route. `software_gpu/drivers/weighted_icd.py` and `software_gpu/drivers/build_weighted_icd.py` are Linux x86-64 CPython 3.11/3.12 + CFFI + XCB developer prototypes supporting only two SHA-pinned shaders, zero sampled images, and no compute or Android WSI. Registering Zink over an incomplete Vulkan surface would violate `#382`'s explicit guard against selecting Zink/Vulkan merely because a Linux loader enumerates the prototype.
   - **WebExtension Native Messaging / GeckoView `MessageDelegate` / WASM Canvas (`clients/firefox-addon/`, `android/geckoview-prototype/`):** Rejected as a website graphics boundary. Standard Firefox for Android extensions do not support external native messaging (`clients/firefox-addon/native-device.mjs` fails closed on `os === "android"` per `#381`), and `android/geckoview-prototype/src/main/cpp/native_renderer.cpp` executes only one fixed 64×64 diagnostic triangle via JNI (`renderTriangle`).

---

## 2. Option Comparison Against Verified Repository Capabilities

| Integration Option | Gecko Entry Boundary | Portable to Android ARM64/x86_64 C++17? | Current Repo Fit | Decision |
| --- | --- | --- | --- | --- |
| **A. Modified Gecko WebGL native GL/GLES/ANGLE provider -> C++17 ARE backend** | `dom/canvas/WebGLContext.cpp` / ANGLE or `GLContext` backend | **Yes** (`native/raster/core.hpp` + `triangle_scene.hpp` already build via NDK CMake for `arm64-v8a` & `x86_64`) | Matches existing `ResourceQueue`, RGBA8/D32 contracts, and single-process app containment; requires extending shader execution (`#384`) & GLES/WebGL state (`#385`) | **SELECTED** for `#384`–`#386` (internal bring-up profile first, then pinned WebGL 1.0 conformance subset) |
| **B. Vulkan ICD + Mesa Zink (`GL -> Vulkan`)** | Vulkan ICD + Zink state tracker | **No (current ICD is Linux Python/CFFI/XCB)** | `native/raster/driver_adapter.cpp` reports `supports_spirv=0`, `supports_vulkan_icd=0`, `supports_wsi=0`; `weighted_icd.py` rejects unknown shaders, uniforms-in-shader, sampled textures, blending, MSAA, stencil | **REJECTED** for initial `#386` WebGL; revisit only if/when full C++17 Vulkan ICD exists |
| **C. Modified Gecko `wgpu` backend (`WebGPU -> ARE`)** | `gfx/wgpu_bindings/src/server.rs` | **Partial (future C++17/Rust FFI)** | No WGSL parser, no general compute dispatch, no storage buffers/atomics/barriers | **DEFERRED** to `#387` after `#386` |
| **D. WebExtension / `MessageDelegate` / JS-WASM Shim** | Extension messaging / JS override | N/A | `#381` explicitly marks Android extensions unsupported for native messaging; `geckoview-prototype` is fixed 1-scene diagnostic only | **REJECTED** |

---

## 3. Code-Verified Gap Matrix (Baseline `ebab919b`)

Every status below was checked directly against the files in `ebab919b`:

| Subsystem | Existing in Repo (`ebab919b`) | Missing for `#382` / `#384`–`#387` | Owner Package |
| --- | --- | --- | --- |
| **Raster Core & Numerics** | `native/raster/core.hpp` (`are::raster::draw`): packed 23-`double` triangle records, top-left edge rule, strict `<` Float32 depth, first-submission tie break, opaque RGBA8, `-fno-fast-math -ffp-contract=off` (`native/raster/driver_adapter.cpp`), ARM64 FPCR FTZ rejection (`android/geckoview-prototype/src/main/cpp/triangle_scene.hpp`). | Dynamic viewport/scissor sub-regions, alpha blending, stencil ops, 4× MSAA native parity (currently only in Python tile/band research paths), indexed uint16/uint32 decoding in pure C++17 (`gather_indexed_vertices` is currently NumPy in `weighted_icd.py`). | `#385` |
| **C ABI Driver Adapter** | `native/raster/driver_adapter.hpp` (`CapabilitiesV1`, `DrawV1`, `are_driver_abi`, `are_driver_capabilities_v1`, `are_driver_draw_v1`): caller-owned disjoint buffer checks, max `4096×4096` (`4,194,304` px), `200,000` triangles/draw. | Pipeline/program handles, uniform/texture descriptor bindings, stateful clear/blend/depth/cull/viewport descriptors, asynchronous/cancellable render pass contracts. | `#382` / `#385` |
| **Resource & Queue Lifecycle** | `native/vulkan/resource_queue.hpp` (`are::vulkan::predevice::ResourceQueue`): byte-budgeted buffers (`<= 64 MiB`), non-recycled handles, `4096×4096` RGBA8+D32 images, draw-record replay. | Texture mip/format/swizzle objects, sampler evaluation in C++17 (note: `weighted_icd.py::sampler_spec` validates metadata only and forbids sampled images), framebuffers with multiple/optional attachments, cross-thread cancellation & context/device-loss reset. | `#385` |
| **Shader Execution (`GLSL ES` / `SPIR-V` / `WGSL`)** | `software_gpu/drivers/spirv_opcode_executor.py` (`RestrictedSpirvProgram`): Python straight-line SSA interpreter for validated GLSL 450 pass-through modules (`29` whitelisted opcodes, max `5000` instructions, rejects branches/loops/textures/compute/descriptors); `build_weighted_icd.py` accepts only 2 exact shader digests. | Portable C++17 shader translation/VM or AOT lowering (no Python on Android); control flow (`OpBranch`, loops), matrix/vector math builtins, UBO/uniform reads, `texture2D` sampling, `discard`, WebGL GLSL ES 1.00 (`#384`/`#386`), WGSL + compute workgroups (`#387`). | `#384` (`#387` for WGSL) |
| **Android Build & Presentation** | `android/geckoview-prototype/` proves `org.mozilla.geckoview:geckoview:161.0.20261118180411` (`arm64-v8a` & `x86_64`), NDK `28.2.13676358`, CMake `3.22.1`, compileSdk `37.2`, source-identity JSON generation (`tools/geckoview_build_identity.py`). | Source-pinned replaceable **Gecko engine build** (`#383`, vs. prebuilt GeckoView AAR), Android `HardwareBuffer` / `ANativeWindow` / compositor surface handoff from C++17 ARE buffer to Gecko compositor without XCB. | `#383` / `#385` |
| **Learning / Optimization Policy** | Canonical `LocalLearner` (`software_gpu/learning.py`, `src/learning.ts`) with host/backend/implementation scopes and deterministic parity verification. | **Initial bring-up classification: fixed-policy / non-optimizing.** Desktop SQLite weights must **never** be copied to Android; any future `LocalLearner` integration on Android must scope by Android device/ABI/driver-revision with parity-checked measurements (`#380` contract). | `#382` / `#385` |

---

## 4. Target Boundary Contract (For `#383`–`#386` Implementation)

### 4.1 Execution & Process Boundary on Android
- **Containment:** All ARE native rendering runs inside the **ARE Android browser application package** (separate App ID from Mozilla Firefox and separate from `de.arelorian.softwaregpu.gecko` diagnostic lab). Preserve Gecko's content-process / origin isolation: untrusted website JS/WebGL commands cross Gecko's normal IPC into the browser's GPU/compositor process boundary, where Gecko calls the native ARE C/C++ adapter.
- **Zero-Trust Validation:** Untrusted website sizes, strides, vertex counts, indices, shader bytecode/source, and texture uploads must be validated and bounded **before** allocation or raster dispatch, preserving `ResourceQueue` non-recycled handles and explicit error codes (`INVALID_VALUE`, `OUT_OF_MEMORY`, `CONTEXT_LOST_WEBGL` rather than silent fallback).
- **Floating-Point & Determinism Invariants:**
  - Compile all ARE raster/shader C++17 units with `-fno-fast-math -ffp-contract=off`.
  - Check/guard ARM64 `FPCR` against flush-to-zero (`FZ`/`FZ16`) before draw entry, continuing `android/geckoview-prototype/src/main/cpp/triangle_scene.hpp`.
  - Wall-clock timings remain observational only; no clock/random state enters deterministic rasterization or the independent `100 ms / 10 Hz` simulation contract.

### 4.2 Minimum API Targets (Staged Admission)
1. **Stage 0 — Internal Bring-up Profile (not advertised as conformant WebGL):**
   - Clear color/depth, single RGBA8+D32 framebuffer, viewport, `TRIANGLES`, `Uint16`/`Uint32` indexed/non-indexed draws, straight-line vertex/fragment attributes + basic uniform `mat4`/`vec4`, `readPixels` RGBA8 readback.
2. **Stage 1 — Minimum Declared WebGL 1.0 Profile (`#386`):**
   - GLSL ES 1.00 vertex/fragment compilation & validation -> `#384` portable C++17 executor;
   - `ARRAY_BUFFER` / `ELEMENT_ARRAY_BUFFER`, `TEXTURE_2D` (RGBA8/RGB8/alpha, nearest/linear, clamp/repeat), depth test (`LESS`/`LEQUAL`/`ALWAYS`/`DISABLE`), alpha blending (`SRC_ALPHA`, `ONE_MINUS_SRC_ALPHA`), `CULL_FACE`, `SCISSOR_TEST`, `clearColor`/`clearDepth`/`clear`;
   - Explicit negative behavior: unsupported WebGL2/extension calls return deterministic WebGL errors (`INVALID_ENUM` / `INVALID_OPERATION` / `null` extension) — **never** silently fall back to hardware Adreno/Mali GPU while attributing output to ARE.
3. **Stage 2 — WebGPU Profile (`#387`, after `#386` milestone):**
   - Separate adapter/device path in Gecko `wgpu_bindings` reporting truthful software-CPU adapter metadata (`limits`, no forged vendor hardware ID), WGSL -> `#384` IR + compute workgroup dispatch.

### 4.3 Budget, Cancellation, Loss, and Truthful Fallback Rules
- **Resource & Draw Budgets:** Bound per-context memory (`ResourceQueue` byte budget enforced, e.g., `<= 128 MiB` initial Android ceiling tunable per device RAM gate in `#388`), `<= 4096×4096` render targets, finite triangle/instruction limits, and explicit OOM (`CONTEXT_LOST_WEBGL`) on exhaustion or budget breach.
- **Cancellation & Context Loss:** Navigating away, tab close, or watchdog deadline aborts pending command buffer submission cleanly before next frame composition; lost contexts fail closed until recreated by the page (`webglcontextlost` / `webglcontextrestored`).
- **Truthful Renderer Attribution:** If the browser selects a non-ARE system GL/Vulkan renderer for an unsupported feature/profile, telemetry and diagnostic receipts must identify that renderer explicitly and never credit ARE with those frames.

### 4.4 Required Evidence & Causal Negative Control (Per `#380` / `#382` / `#388`)
Every future `#382` trace probe, `#383` Gecko build, and `#388` Galaxy Tab A9 acceptance run must record:
- Exact pinned upstream Gecko commit SHA + Mozilla source files modified + patch set SHA-256;
- Exact ARE repository commit SHA (`git rev-parse HEAD`) + compiled `libare_browser_*.so` SHA-256 + signed APK SHA-256 & signing-certificate fingerprint;
- Exact CLI / UI test commands, raw `readPixels` / compositor framebuffer SHA-256 digests, and pinned Khronos WebGL Conformance / WebGPU CTS revision + full pass/fail/skip counts;
- **Causal Negative Control:** An explicitly unsupported shader opcode, malformed uniform/buffer bound, or unimplemented GL capability probe must return a visible browser error / rejected frame with **zero** fallback pixels credited to ARE and unchanged valid-frame counters.

---

## 5. Open External Gates Required to Close `#382`

Because this container does not host an upstream Firefox/Gecko source tree, Android NDK browser build, or Galaxy Tab A9 device, the following items in `#382` remain **NOT EXECUTED**:
- [ ] Pin exact upstream Gecko revision (newer or aligned with GeckoView `161.0.20261118180411` / `b00bde68873aedb80bea5c3ff8eba8344b50d3b4`) and verify exact C++/Rust call chain (`dom/canvas/WebGLContext.cpp` -> GL/ANGLE provider -> Gecko compositor surface) in an executable browser build (`#383`).
- [ ] Run the controlled unchanged-page probe + causal negative control in that real built browser on x86_64 emulator and physical Galaxy Tab A9 (`arm64-v8a`, `#388`).
- [ ] Propagate frozen C++17 header interface signatures into `#384` (shader translator/executor) and `#385` (state/resource/Android presentation) once `#383` confirms the exact Gecko provider hook ABI.
