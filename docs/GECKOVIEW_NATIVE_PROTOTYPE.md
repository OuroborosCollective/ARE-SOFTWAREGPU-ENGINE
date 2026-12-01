# GeckoView: native ARE diagnostic prototype

This standalone Android application draws one fixed scene with the existing
ARE C++ rasterizer, then sends the actual RGBA bytes through a bundled
GeckoView WebExtension into a canvas. It admits a successful receipt only after
the browser verifies every pixel and reads the canvas back with the same hash.

The prototype is separate from `android/app`, the HTTPS Gradio companion, and
from the submitted Firefox add-on. It neither resubmits that add-on nor changes
the companion's build or release workflow. It does not replace Gecko's WebGL,
WebGPU, compositor, or platform GPU drivers.

## Runtime path

1. The app installs its APK-bundled extension with `ensureBuiltIn`. It waits
   for the extension's real `optionsPageUrl`, then loads that local page.
2. That page asks its own background page to connect to `are_renderer`.
   The Java host admits only its exact extension ID, background URL, extension
   environment, and background session. Navigation is restricted to the local
   options page. The extension has no host permissions or content scripts;
   its CSP disallows network connections, frames, and external resources.
3. The native Android **Szene rendern** button posts a bounded command through
   the real native-messaging port. The background relays the request back to
   Java. The host permits one in-flight request, checks its exact keys, scene,
   ID, and phase, and dispatches rendering to a single worker thread.
4. JNI calls the unchanged `native/raster/core.hpp`. A fresh 64 × 64 opaque
   frame receives one red triangle at `(0,0)`, `(0,64)`, `(64,0)`.
   The adapter preserves the core's floating-point guards and additionally
   rejects ARM64 FPCR flush-to-zero modes. No clock or random value enters the
   native scene. Aurion's simulation and 100 ms / 10 Hz tick are not involved.
5. Java hashes the actual 16,384 RGBA bytes and sends that bounded frame to the
   background. The page independently checks every pixel against `x + y < 63`,
   computes a WebCrypto hash, paints the received bytes with `putImageData`,
   and hashes the bytes returned by `getImageData`.
6. The page's acknowledgement returns over the same port. Only matching native,
   browser, and canvas hashes admit the receipt. Java closes and syncs the
   pixel file before atomically publishing the JSON receipt as its commit
   marker. An absent receipt is not success.

The bridge deadline is disarmed after a valid acknowledgement, before
persistence starts. A completed file write and its later Android UI update
are separate events; the harness waits a bounded time for the actual expected
UI status after reading a receipt. A failure or deadline still rejects the run.

The **Abweisung prüfen** button sends an unsupported scene through the same
bridge. Java rejects it before dispatching to JNI. Its receipt records the
unchanged native invocation count and requires a real browser acknowledgement;
it has no pixel file. There is no fallback image or synthetic success path.

**Diagnose neu starten** explicitly recreates the Activity after a completed
request or a terminal error. It does not depend on Android destroying an
Activity when the user presses Back. The previous session, port, callbacks,
and worker are closed; the one-per-process GeckoRuntime is reused. The new
Activity clears old private receipts and starts its request/invocation counts
at zero. The first terminal error is preserved until this explicit restart.
The dynamic native status uses a resource ID for automation, leaving its text
available to accessibility services.

The app permits at most 32 requests per activity lifetime. Diagnostic receipts
are private app files and are cleared when the activity starts. This is a
bounded single-scene transport experiment, not a frame-streaming architecture.

## Files and ownership

| Surface | Files | Responsibility |
| --- | --- | --- |
| Existing deterministic core | `native/raster/core.hpp`, `native/symbolic/core.hpp` | Authoritative CPU computation; unchanged by this prototype. |
| Native adapter | `android/geckoview-prototype/src/main/cpp/` | Fixed input, JNI byte/counter boundary, ABI and FP-environment admission. |
| Runtime and effects | `android/geckoview-prototype/src/main/java/` | Actual Gecko runtime, sender checks, ordered bridge, worker dispatch, private file I/O. |
| Browser projection | `android/geckoview-prototype/src/main/assets/extension/` | Local diagnostic UI, actual byte transfer, independent pixel check and canvas readback. |
| Build provenance | `tools/geckoview_build_identity.py` | Clean committed source verification and native source fingerprint. |
| Regression tests | `software_gpu/tests/test_geckoview*.py`, `tools/geckoview-tests/` | Native host execution, independent oracle and verifier rejection tests. Fixtures are not runtime evidence. |
| Android evidence | `tools/geckoview_prototype_smoke.py` | Real APK inspection, owned emulator, observed UI controls, private files, screenshots, installed-APK readback. |
| CI | `.github/workflows/geckoview-prototype.yml` | Isolated ABI builds and actual x86_64 runtime gate. |

## Pinned build

The independent project needs its own toolchain because the selected GeckoView
AAR declares `minCompileSdk=37`, `minCompileMinorSdk=2`, and `minSdk=26`.

| Component | Version |
| --- | --- |
| GeckoView stable | `org.mozilla.geckoview:geckoview:161.0.20261118180411` |
| Android Gradle Plugin | `9.5.3` |
| Gradle | `9.6.0` |
| Gradle distribution SHA-256 | `bbaeb2fef8710818cf0e261201dab964c572f92b942812df0c3620d62a529a01` |
| JDK | `17` |
| Compile platform | `platforms;android-37.2` |
| Build Tools | `37.0.0` |
| NDK | `28.2.13676358` |
| CMake | `3.22.1` |
| Minimum / target API | `26` / `35` |
| APK ABIs | Separate `arm64-v8a` and `x86_64`; no universal APK. |

From a clean committed checkout with these tools installed:

```sh
gradle -p android/geckoview-prototype \
  "-PareSourceSha=$(git rev-parse HEAD)" assembleDebug --no-daemon
```

The source identity task always checks HEAD, tracked bytes, and untracked
source files before generating `assets/are-gecko-build.json`. It checks actual
Git blobs, so `assume-unchanged` cannot hide a changed input. Known local build
directories are excluded; unknown sources are not. Commit a change before
building its revision-bound artifact. A dirty build cannot claim clean
revision provenance.

The repository's scoped LF attributes preserve the actual committed text
bytes even in a Windows checkout using `core.autocrlf=true`. Binary assets are
excluded by Git's text auto-detection. The identity verifier still compares
raw bytes; it does not normalize a changed source into an accepted hash.

The asset contains the commit SHA, exact GeckoView version, and the sorted
`{path, bytes, sha256}` manifest of these five native inputs:

```text
native/raster/core.hpp
native/symbolic/core.hpp
android/geckoview-prototype/src/main/cpp/triangle_scene.hpp
android/geckoview-prototype/src/main/cpp/native_renderer.cpp
android/geckoview-prototype/src/main/cpp/CMakeLists.txt
```

`native_source_sha256` hashes the manifest encoded with sorted object keys,
compact JSON separators, and UTF-8. The emulator harness reconstructs the
expected asset from the checked-out commit rather than trusting the APK's own
identity. It also inspects both APKs' ELF architectures and actual JNI/Gecko
libraries, verifies signing and alignment, and hashes the installed APK again.

## Verification and evidence scope

Focused regression commands:

```sh
python3 -B -S -m unittest discover -s software_gpu/tests -p 'test_geckoview*.py' -v
node --test tools/geckoview-tests/*.test.mjs
```

The native host tests execute real C++ rasterization, verify every RGBA and
depth element, repeat the draw, change the real floating-point environment,
and require the core to reject a fast-math compilation. The JS tests exercise
protocol and byte-validation boundaries; they do not stand in for a browser.
The identity tests use explicitly disposable Git repositories. Verifier unit
fixtures never become Android receipts.

The dedicated workflow builds both ABIs and installs **x86_64** into a fresh,
job-owned API 35 emulator. It finds enabled native controls in current
UIAutomator output, taps their observed bounds, and verifies:

- two actual render requests, `render-1` and `render-2`, with byte-identical
  frames and native invocation counts 1 and 2;
- all three hashes and every pixel against an independent Python oracle;
- the actual native counters `[4096, 2016, 2016]`, off-UI execution, and source
  identity;
- unsupported `reject-3`, browser acknowledgement, native count still 2, and
  absence of `reject-3.rgba`;
- a controlled Activity restart, removal of the prior private receipts, and
  a new actual `render-1` with invocation count 1 and the same independent
  pixel oracle; original receipts are exported before the restart;
- process liveness, installed APK bytes, successful uninstall, and emulator
  ownership/cleanup.

The fixed scene's expected RGBA SHA-256 is:

```text
4b0b968560730b1a283a0f00946021da727ec963a7311ca120422424a841e91a
```

CI preserves the debug APKs and runtime output under the artifact name
`geckoview-prototype-debug-only-<source-sha>-<attempt>`. Runtime output includes
the private render/rejection receipts, actual RGBA files, screenshots and UI
trees, logcat, installed-package checks, and the final
`geckoview-emulator-smoke.json`. That final receipt is created only after all
runtime checks and uninstall pass. Failure output is kept without a passing
receipt.

APK bytes, Activity start time, observed bridge-ready elapsed time, process
PSS, and the two JNI render durations are observations, not a statistical
benchmark. PSS is the Android process sample reported by `dumpsys meminfo`;
it is not a guarantee of complete multiprocess Gecko memory accounting.
Emulator timings do not establish handset performance. ARM64 is built and
inspected but requires separate physical-device execution. The debug signing
key is for testing; this is not a production-signed Android release.

## Version-specific source references

- [GeckoView WebExtension guide](https://firefox-source-docs.mozilla.org/mobile/android/geckoview/consumer/web-extensions.html)
- [Pinned GeckoView sources](https://maven.mozilla.org/maven2/org/mozilla/geckoview/geckoview/161.0.20261118180411/geckoview-161.0.20261118180411-sources.jar)
- [Pinned GeckoView POM](https://maven.mozilla.org/maven2/org/mozilla/geckoview/geckoview/161.0.20261118180411/geckoview-161.0.20261118180411.pom)
- [AGP 9.5 compatibility](https://developer.android.com/build/releases/agp-9-5-0-release-notes)
- [Compile SDK DSL](https://developer.android.com/reference/tools/gradle-api/9.5/com/android/build/api/dsl/CompileSdkSpec)
- [Android 16 KiB page-size support](https://developer.android.com/guide/practices/page-sizes)

The pinned sources archive was inspected with SHA-256
`1bce143ea2e4283993369f7876ab694f063fdf7be744d6099d0070fac9c4b072`;
its POM identifies Mozilla source revision
`b00bde68873aedb80bea5c3ff8eba8344b50d3b4`. In this API,
`AddonManagerDelegate.onReady` is the metadata readiness boundary, and
`setMessageDelegate` can synchronously release pending connections. The host
therefore establishes its validated sender origin before registering the
message delegate.
