# WorldForge internal aggregate QA lane (opt-in candidate)
This is internal owner-project infrastructure; never part of the commercial Unity
package, no customer telemetry or automatic download, no raw geometry or customer
data. Static QA can guide reviewed rules and presets, not measure FPS, traversal,
renderer frame budgets, or establish model quality. Geometry adjacency/world-Y
continuity, terrain support/holes, physical crossing and intentional bridge/gap are
distinct evidence; the current static projection marks the latter unknown/unmeasured.

## Compatibility and admission
The existing v1 SQLite learner, triggers, stream, immutable batches, ack watermark,
stage path and exporter are unchanged. Explicit QA enable creates only
`are_worldforge_qa_*_v1` tables/triggers alongside them in the existing database.
The new stream is derived from the v1 stream ID, separately identified and separately
leased with the existing lease schema/connector. No existing records are copied into
QA or interpreted as comparisons.
 A positive `terrain-seam` comparison must record
nonzero, uncapped seams and equal total/eligible terrain, seam-pair and seam-sample
counts in both runs. Dropping a tile or reducing measured coverage cannot be an
accepted seam example. The general static gate still permits genuine single-tile
scene-layout QA; partial/changed coverage remains a separate needs-review or
rejected comparison. Aggregate equality is NOT seam identity: the owner-reviewed
private scope/review evidence must bind the actual matched seam witness and
sampling plan, and the applied rule/preset revision, before using an accepted
comparison to learn a repair. Scope changes belong to a different task/contract. The QA event/batch/context protocols are explicitly
typed. Existing v1 parsers and consumers continue reading `data/<learner-stream>/`
only; typed consumers must explicitly select `worldforge-qa/data/<qa-stream>/`.
Same private Hugging Face dataset, same authenticated connector. Do not mix the
schemas in v1 shards or auto-discover all dataset JSONL as homogeneous learning data.
Explicit dataset consumer configuration/readback compatibility is a deployment gate.

Admission needs actual completed native runs, an exact source/dependency inventory,
scope/context/revision/log/receipt evidence and an exact-hash owner-reviewed
allowlist. Every allowed asset is verified original/procedural owner-owned content,
not inferred from a folder. Fixed projection omits names, paths, mesh data, arbitrary
scope, labels and user/customer content. Source family binds correlated revisions and
samples to the same holdout group. Synthetic tests use a distinct non-production
schema and cannot be promoted or exported.
Admission writes an export-ineligible comparison. Promotion requires a canonical
reviewed production record and an exact SHA-pinned export policy authorizing its
family, task, scope contract and allowlist. Approve a family once; review new inputs
and scope expansions; no manual per-batch approval once genuinely activated. The
first real type/partition delivery requires root review and authenticated readback.
The optional owned feed gate is an isolated stricter policy helper, not installed into
the existing feeder, and never authorizes already collected records retrospectively.

## Runtime contract and prerequisites
Do not enable on the production DB, overwrite the delivery checkout, modify timers
or activate until reviewed code, native receipt, rights manifest and consumer
partition tests are complete. Back up the DB and lease consistently first; preserve
old rows/leases/stream and compare readback. Bridge and delivery interpreter source
must be the same reviewed revision; the existing deployment may use two different
venvs. Ensure explicit allowlist/policy pins are root-controlled. Existing timers
remain unchanged by default. After approval: explicit QA enable and promote via
`python -m software_gpu.training.worldforge_qa_outbox` (see --help).
The existing stage and deliver commands have `--include-worldforge-qa`; enable
these only in the reviewed existing timer configuration. Default v1 commands have no
QA schema creation or network effect. QA stages at `export-staging/worldforge-qa-v1/`
with immutable canonical bytes; exact DB-verification is repeated after making private
transfer copies. One pending QA batch, bounded to 1500 comparisons / 64 MiB.
Delivery acquires and renews the separate stream lease (20 minutes, exceeding the existing 15-minute delivery systemd TimeoutStartSec); requires exact official Hugging Face endpoint, exact private dataset identity,
valid remote manifest history, exact existing-file bytes and CAS commit. Every
uploaded role (including manifest) is read back at immutable returned revision and byte-compared; all three exact pinned paths/revisions are required for ack;
authenticated private readback is checked again before the separate QA ack.
Ambiguous failures stay pending and retry the same HF partition; no automatic second
destination for QA. Never fake native proofs or test deliveries. Consumer paths and
schema must be explicitly tested before first live export, and rollback disables QA
flags without changing v1 or deleting pending QA outbox records.

## Offline verification and future product updates
Integration tests use temporary actual SQLite v1 schema, synthetic test-only protocol
rows, existing ack + pending batch and lease, separate QA lease and idempotent
replay/ack. These are local contract tests, not actual remote delivery or Unity
runtime claims. Existing delivery unit tests use an in-memory connector fixture,
never real network/token. Production typed schema remains empty without actual
native evidence; no test projection reaches the dataset.
For commercial updates, reviewed offline static rules/presets only: grouped
source-family holdout (not frames/revisions from same world on both sides),
predeclared quality criteria and native regression/compatibility with previous
product settings, GUIDs and report schema. Per-frame and physical traversal labels
remain separate evidence types; current static lane cannot assert them. No network
learning, engine download, bundle dependence, model quality or rendering improvement
claim without separate actual evidence.
