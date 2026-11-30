# ARE GeckoView native diagnostics

Build instructions, runtime boundaries and toolchain pins are in
[the prototype documentation](../../docs/GECKOVIEW_NATIVE_PROTOTYPE.md).
Application ID: `de.arelorian.softwaregpu.gecko`; launcher label: **ARE GeckoView Lab**.

## Actual runtime evidence

Source revision **`995419a3be8521491522b82767cc25308f654afe`** passed the
[real x86_64 emulator run](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46470719275)
on 2026-11-30. Its
[PR test merge also passed](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46470732420).
These are records of those exact revisions; a later commit's execution must
be assessed from its own workflow and embedded source identity.
The later review corrections add a controlled Activity-restart check and
bounded UI-status waiting. The archived run below predates those additions;
it is not relabeled as evidence for their execution.

The [verbatim runtime receipt](../../evidence/geckoview-native-995419a3/geckoview-emulator-smoke.json),
[build identity](../../evidence/geckoview-native-995419a3/build-identity.json),
both raw RGBA files, two render receipts, the rejection receipt, and an
[actual emulator screenshot](../../evidence/geckoview-native-995419a3/after-render-2.png)
are retained in `evidence/geckoview-native-995419a3/`.
They were extracted without rewriting from artifact **15404255409**, after
independently downloading and verifying its complete ZIP SHA-256:

```text
5431783eb3698a0e91cc82aaa8b9a854ba9ac80fadefb49a63709e997438f44d
```

The extracted runtime receipt's SHA-256 is:

```text
6c488ecf768e3d3e8a593df8ac229c5e8bac3feb2366760299ca489d0e840a26
```

The download's APK hashes and byte sizes were independently checked again.
Both raw frames were checked against the complete pixel oracle, their three
hashes, and a build identity reconstructed from the committed source. The
rejection receipt preserves native invocation count 2.

| Observation in that push run | Actual value |
| --- | --- |
| ARM64 debug APK | 204,427,747 bytes / 194.96 MiB; built and inspected only |
| x86_64 debug APK | 223,692,635 bytes / 213.33 MiB; actually installed and executed |
| Android Activity `TotalTime` | 2,905 ms |
| Observed bridge-ready elapsed time | 13,648 ms, including harness observation overhead |
| Android process PSS sample | 284,582 KiB / 277.91 MiB; not complete multiprocess accounting |
| Two native JNI durations | 396,982 ns and 336,301 ns |
| Scene output | 16,384 RGBA bytes, 2,016 red pixels, identical on repeat |

These are two diagnostic draws on an API 35 x86_64 emulator, not a physical
device benchmark or evidence of sustained rendering performance. ARM64
device execution remains unverified. The APKs use test signing.

The [download artifact](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46470719275/artifacts/15404255409)
also contains the APKs, UI trees, signature checks and logcat. Its configured
expiry is **2026-12-14**; the selected original evidence above remains in Git.
For a newer APK, use that revision's **GeckoView native prototype** workflow
artifact and inspect its embedded identity.

## Regression scope

The focused suite passed **30 Python tests**, including four actual C++
renderer tests, and **10 Node protocol/byte tests**. The complete Python 3.12
suites on this revision each reported **1,024 tests, OK**:
[Ubuntu](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46470732604/job/142031552109)
with 19 skips and
[Windows](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46470732604/job/142031552416)
with 73 skips. Skipped cases are not claimed as executed runtime evidence.

The first Android build rejected the legacy Gradle SourceSet provider
registration. The successful revision uses the supported generated-directory
Variant API and preserves the source-provenance gate. No deterministic core
header was changed.
