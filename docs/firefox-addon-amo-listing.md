# AMO submission draft — ARE SoftwareGPU Diagnostics

This is an unpublished update draft for the existing add-on. It does not change
the public AMO listing or describe the historically approved 1.2.55 bytes. A new
submission needs explicit owner approval, an exact source revision, reproduced
archives, the native companion receipt and separate browser runtime evidence.
The tracked version remains a development template until that release is chosen.

| Field | Proposed value |
| --- | --- |
| Name | ARE SoftwareGPU Diagnostics |
| Version | Not assigned; tracked 0.1.0 remains the development template |
| Existing slug | are-softwaregpu-diagnostics |
| Summary | Render local 3D meshes through the optional ARE CPU companion, verify returned pixels, and inspect browser graphics. |
| Primary category | Web Development, if available in the submission form |
| Platforms | Native companion: Linux desktop preview; browser diagnostics: desktop Firefox. No Windows-native or Android-native claim |
| Source | https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE |
| Project homepage | https://arelogic.space/projects/are-softwaregpu-engine/ |
| Support website | https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/issues |
| Author | Thomas Markgraf (pseudonym: OuroborosCollective) |
| License | Custom: PolyForm Noncommercial License 1.0.0; use the exact repository LICENSE.md text |
| Data declaration | `required: ["none"]` for the classified personal/telemetry categories; numeric render transfer to the local companion is explicitly disclosed. This is the submitted declaration, not a Mozilla review decision |

Do not invent a support email, organization registration, ownership credential,
store status, Firefox endorsement, performance result, or native-driver claim.

## Description

ARE CPU Render Studio opens a local workspace for 3D geometry. Connect the
separately built ARE native companion, inspect the included models or select a
triangulated OBJ, and adjust camera rotation, elevation, distance and render size.
The existing ARE C++ rasterizer computes the image on the CPU. The extension
checks the returned pixels and reads back the displayed canvas before enabling
PNG and evidence export.

The companion is required for native rendering and targets Linux desktop Firefox.
Before enabling **Connect & allow local rendering**, the extension checks
`runtime.getPlatformInfo`: on Firefox for Android and other unsupported platforms
(or if platform detection fails), native connection stays disabled without
requesting `nativeMessaging` or recommending companion installation, while
**Browser diagnostics** remains usable and any future ARE Android browser is
identified as a separate application. On Linux desktop, Firefox asks for the
optional permission to communicate with local programs only after **Connect &
allow local rendering** is selected, beside the explanation of the local numeric
transfer. While connected, camera and model changes send another bounded render
request. **Disconnect** stops subsequent requests. Missing companions and denied
permissions remain unavailable states. This preview supports bounded
vertex-color geometry at up to 256 × 256, not imported textures, PBR materials or
arbitrary shader programs. It does not replace Firefox's WebGPU adapter or
install a system GPU driver.

**Browser diagnostics** retains the separate WebGL/WebGPU shader and full-pixel
checks. Those browser results do not identify the ARE native engine.

The extension makes no diagnostic network request, uses no analytics and reads
no browsing history. Numeric mesh geometry, camera and render parameters travel
only to the local companion. They are held in memory unless the user exports a file.
An exported evidence JSON includes that geometry and the raw image: inspect it
before sharing. See the accompanying privacy document.

## Reviewer instructions

1. Install the exact candidate XPI temporarily in desktop Firefox 142 or later.
   The toolbar action opens **ARE CPU Render Studio**. The first state contains
   no rendered image, and export buttons are disabled.
2. Without installing the companion, select **Connect & allow local rendering** and
   handle the genuine optional permission prompt. The missing host must be
   reported as unavailable; no native success or fabricated preview appears.
3. For the native path, use the separately built Linux companion and its pinned
   receipt. Follow [the native setup instructions](firefox-native-device.md).
   This is independent of the XPI; no native executable is hidden inside it.
4. Connect, render the initial 3D model, and compare the actual canvas readback
   hash with the host frame. Re-rendering the same view must preserve color and
   depth hashes; changing camera or geometry should change the corresponding
   frame. Request IDs and exact payload hashes bind each response separately.
5. Import a local, triangulated OBJ within the documented budgets. No material
   or external resource may be fetched. Verify PNG and evidence downloads.
6. Disconnect during/after rendering. Current success and exports must be
   cleared. Closing the page must close its native connection.
7. Select **Browser diagnostics** to exercise the original independent checks.
   These require no native host or optional permission. An unavailable WebGPU
   adapter must not be reported as a successful graphics check.

All packaged JavaScript, CSS, HTML and SVG are readable source. There are no
bundled third-party JavaScript dependencies or downloaded executable scripts.
The source ZIP rebuilds the XPI with a standard-library Python packager; the
same ZIP also contains the companion's complete explicit source closure and
focused native-process tests. The companion build and dependencies have their
own source/binary receipt. The XPI ships the repository's exact license and notice.

## Reproduce the submitted extension

Use Python 3.11 or 3.12. The add-on packager needs only the Python standard
library; no JavaScript installation or network build step is required. Extract
the source ZIP into an empty directory and run from its root. Set `ARE_VERSION`
to the version actually present in `clients/firefox-addon/manifest.json`:

```bash
ARE_VERSION="$(python -c 'import json; print(json.load(open("clients/firefox-addon/manifest.json"))["version"])')"
python -B tools/package_firefox_addon.py \
  --version "$ARE_VERSION" --output-dir /absolute/new-review-addon
```

The output directory must be outside the extracted source tree if the companion
review below will use that tree. Compare both the generated unsigned XPI and
source ZIP with the corresponding SHA-256 values in the submitted package
receipt. The complete archive includes an intentionally empty Python package
initializer; runtime XPI entries are still required to be nonempty.

New versioned packages serialize the manifest with `json.dumps(..., indent=2)`
and **no terminal LF**, matching the inspected Mozilla
[`repack_fileupload` implementation](https://github.com/mozilla/addons-server/blob/5592c45b5a3e8f18ec5fe8dfdf026f429d111bc6/src/olympia/files/tasks.py).
The tracked development manifest is not rewritten. This prepares future upload
bytes; it does not assert which server feature flags are active or that Mozilla
has approved an upload. The signed-payload verifier still requires exact runtime
bytes. The observed historical 1.2.55 final-LF difference remains rejected as
`AMO_SIGNED_RUNTIME_CHANGED`; historical archives and results are not normalized
or relabeled.

## Build the separate Linux companion from the source ZIP

The native build requires Linux, Git, Python 3.11 or 3.12, NumPy and a C++17
compiler available as `g++`. The demonstrated native environment was Linux
x86_64, Python 3.12.16, NumPy 2.3.5 and GCC 14.2. This does not claim Windows,
Android or ARM native validation. The
[Mozilla source review guide](https://extensionworkshop.com/documentation/publish/source-code-submission/)
asks for build requirements and exact rebuild instructions; use the stated
native platform when reproducing this CPU evidence.

For example, prepare an isolated interpreter outside the source tree:

```bash
python3.12 -m venv /absolute/are-review-venv
/absolute/are-review-venv/bin/python -m pip install numpy==2.3.5
```

The source ZIP contains original C++/Python sources and the builder. It does not
bundle a Python interpreter, compiler, NumPy installation or a ready-to-install
native executable. The native builder deliberately records the actual Git
checkout identity. A ZIP has no original Git object database, so initialize a
**new local review commit** in the extracted tree before invoking it:

```bash
cd /absolute/extracted-source
git init
git add -- .
git -c user.name='Local source reviewer' \
  -c user.email='local-review@example.invalid' \
  -c commit.gpgsign=false -c core.hooksPath=/dev/null \
  commit -m 'Local review of extracted ARE source archive'
git status --porcelain
/absolute/are-review-venv/bin/python -B tools/build_firefox_native_host.py \
  --output-dir /absolute/new-review-host
```

`git status --porcelain` must be empty. This review commit is a new local
identity. It is **not the original release commit**, and its value is not a
reconstruction of the canonical repository history. The builder's receipt
truthfully records that local identity plus the exact source, interpreter,
dependency and binary hashes. Compare its source-file hashes with the submitted
source inventory; do not copy the original release SHA into a new receipt.

When a canonical checkout is preferred, obtain the full repository instead and
select the exact 40-character `source_sha` from the package receipt. The AMO
approval notes link directly to that revision. Do not substitute current `main`:

```bash
git clone https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE.git /absolute/are-canonical-source
cd /absolute/are-canonical-source
ARE_SOURCE_SHA='replace-with-the-40-character-source-sha-from-the-package-receipt'
git checkout --detach "$ARE_SOURCE_SHA"
git status --porcelain
/absolute/are-review-venv/bin/python -B tools/build_firefox_native_host.py \
  --output-dir /absolute/new-canonical-host
```

Both paths only stage the host. Review its generated `INSTALL.md`, receipts,
license notices and Native Messaging manifest before any per-user registration.
The staged launcher contains local absolute paths and is not a portable binary
distribution. See [the native setup contract](firefox-native-device.md) for
registration, isolation and uninstall instructions. The companion remains
separate from the XPI and no compilation occurs during a render request.

The source archive includes a real native-process integration test:

```bash
PYTHONDONTWRITEBYTECODE=1 /absolute/are-review-venv/bin/python -B software_gpu/tests/test_firefox_native_host.py -v
PYTHONDONTWRITEBYTECODE=1 /absolute/are-review-venv/bin/python -B software_gpu/tests/test_firefox_native_host_build.py -v
```

The environment setting also prevents child Python processes from adding
untracked bytecode caches to the review checkout. These tests build the actual
C++ bridge, check real framed host processes and verify the included license
files. This is
distinct from running the extension in Firefox. For the latter, use the
documented `tools/firefox_native_runtime.py` harness with a separately verified
Firefox installation receipt, the candidate XPI and the newly staged host.

## Proposed update notes

Adds a local native CPU mesh workspace, bounded OBJ import, interactive camera,
explicit companion connection, SHA-bound native/canvas readback, PNG export and
portable JSON render evidence. Keeps browser diagnostics separately accessible.
This draft is not approval to submit, sign, publish or advertise a driver.
