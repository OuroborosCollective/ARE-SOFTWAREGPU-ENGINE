# ARE GeckoView native diagnostics

Build instructions, runtime boundaries and toolchain pins are in
[the prototype documentation](../../docs/GECKOVIEW_NATIVE_PROTOTYPE.md).
Application ID: `de.arelorian.softwaregpu.gecko`; launcher label: **ARE GeckoView Lab**.

## Actual runtime evidence

Source revision **`dc4037e59361f8797c93d794fe1168ca2c0486e8`** passed the
[real x86_64 emulator run](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46475979860)
on 2026-11-30. Its
[PR test merge also passed](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46475994908)
with receipt revision `52da7750e6b3887e8f75c6e9c148f047db7544a2`.
These are records of those exact revisions; a later commit's execution must
be assessed from its own workflow and embedded source identity.

Both runs passed all 14 checks. After two native renders and an unsupported-scene
rejection, the harness tapped the observed **Diagnose neu starten** button.
The Activity was recreated in the same process, prior private receipts were
absent, and a new `render-1` produced the same pixels with native invocation
count 1. This is a controlled restart of a healthy Activity, not an injected
fault-recovery test. Installed APK bytes were checked before and after restart.

The [verbatim runtime receipt](../../evidence/geckoview-native-dc4037e5/geckoview-emulator-smoke.json),
[build identity](../../evidence/geckoview-native-dc4037e5/build-identity.json),
all three raw RGBA files and render receipts, the rejection receipt, two UI
trees, and an [actual screenshot after restart](../../evidence/geckoview-native-dc4037e5/after-restarted-render-1.png)
are retained in `evidence/geckoview-native-dc4037e5/`.
They were extracted without rewriting from artifact **15406251057**, after
independently downloading and verifying its complete ZIP SHA-256:

```text
950f51d092cbb02027baaab395ff64b6d6026eced3f090836a2e8403c3e61694
```

The extracted runtime receipt's SHA-256 is:

```text
135347ce50e2fef5693e5bfbfae2e40fc75e243c5a9d13e65442ea38e5176e1b
```

The downloaded APK hashes, byte sizes, native ELF headers and embedded identity
were independently checked again. All three raw frames were checked against
the complete pixel oracle, their three hashes, and a build identity reconstructed
from a clean checkout of the committed source. The rejection receipt preserves
native invocation count 2. The two retained UI trees show **Bereit** after the
restart and **Bild geprüft** after its new native render.

| Observation in that push run | Actual value |
| --- | --- |
| ARM64 debug APK | 204,427,803 bytes / 194.96 MiB; built and inspected only |
| x86_64 debug APK | 223,692,691 bytes / 213.33 MiB; actually installed and executed |
| Android Activity `TotalTime` | 2,895 ms |
| Observed bridge-ready elapsed time | 15,570 ms, including harness observation overhead |
| Observed restart-ready elapsed time | 4,092 ms, including harness observation overhead |
| Android process PSS sample | 275,084 KiB / 268.64 MiB; not complete multiprocess accounting |
| First two native JNI durations | 2,150,548 ns and 684,341 ns |
| Native JNI duration after restart | 629,816 ns |
| Scene output | 16,384 RGBA bytes, 2,016 red pixels, identical in all three renders |

These are three diagnostic draws on an API 35 x86_64 emulator, not a physical
device benchmark or evidence of sustained rendering performance. ARM64
device execution remains unverified. The APKs use test signing.

The [download artifact](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46475979860/artifacts/15406251057)
also contains the APKs, UI trees, signature checks and logcat. Its configured
expiry is **2026-12-14**; the selected original evidence above remains in Git.
For a newer APK, use that revision's **GeckoView native prototype** workflow
artifact and inspect its embedded identity.

The earlier [995419a3 evidence](../../evidence/geckoview-native-995419a3/)
remains unchanged. That run predates the lifecycle corrections and controlled
restart check; it does not prove their execution.

## Regression scope and review corrections

The focused suite passed **31 Python tests**, including four actual C++
renderer tests and a real CRLF-clone test, plus **10 Node protocol/byte tests**.
The complete [Ubuntu Python 3.12 suite for this revision](https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/actions/runs/46475995159/job/142050192423)
reported **1,025 tests, OK**, with 19 skips. Skipped cases are not claimed as
executed runtime evidence.

The first Windows runs of the new timeout test exposed an invalid test
assumption: a 4 ms sleep need not advance a coarse monotonic clock beyond a
2 ms deadline. The late-observation fixture now waits for observed clock
progress; the 2 ms deadline, failure assertion and production waiter are
unchanged. Results for subsequent revisions belong to their own CI runs.

The review corrections preserve the first terminal error, cancel the ACK timer
before evidence persistence, expose dynamic status through a resource ID,
wait boundedly for UI updates, and provide the explicit Activity-restart
control. Scoped LF attributes keep committed source bytes identical in
Windows checkouts without weakening the raw-byte provenance comparison.

The first Android build rejected the legacy Gradle SourceSet provider
registration. The successful revision uses the supported generated-directory
Variant API and preserves the source-provenance gate. No deterministic core
header was changed.
