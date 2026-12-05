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
| Data collection | None; `required: ["none"]` declared in the manifest |

Do not invent a support email, organization registration, ownership credential,
store status, Firefox endorsement, performance result, or native-driver claim.

## Description

ARE CPU Render Studio opens a local workspace for 3D geometry. Connect the
separately built ARE native companion, inspect the included models or select a
triangulated OBJ, and adjust camera rotation, elevation, distance and render size.
The existing ARE C++ rasterizer computes the image on the CPU. The extension
checks the returned pixels and reads back the displayed canvas before enabling
PNG and evidence export.

The companion is required for native rendering. Firefox asks for the optional
permission to communicate with local programs only after **Connect local
renderer** is selected. Missing companions and denied permissions remain
unavailable states. This preview supports bounded vertex-color geometry at up
to 256 × 256, not imported textures, PBR materials or arbitrary shader programs.
It does not replace Firefox's WebGPU adapter or install a system GPU driver.

**Browser diagnostics** retains the separate WebGL/WebGPU shader and full-pixel
checks. Those browser results do not identify the ARE native engine.

The extension makes no diagnostic network request, uses no analytics and reads
no browsing history. Selected mesh data travels only to the local companion.
An exported evidence JSON includes that geometry and the raw image: inspect it
before sharing. See the accompanying privacy document.

## Reviewer instructions

1. Install the exact candidate XPI temporarily in desktop Firefox 142 or later.
   The toolbar action opens **ARE CPU Render Studio**. The first state contains
   no rendered image, and export buttons are disabled.
2. Without installing the companion, select **Connect local renderer** and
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
companion build and dependencies have their own source/binary receipt. The XPI
ships the repository's exact license and notice.

## Proposed update notes

Adds a local native CPU mesh workspace, bounded OBJ import, interactive camera,
explicit companion connection, SHA-bound native/canvas readback, PNG export and
portable JSON render evidence. Keeps browser diagnostics separately accessible.
This draft is not approval to submit, sign, publish or advertise a driver.
