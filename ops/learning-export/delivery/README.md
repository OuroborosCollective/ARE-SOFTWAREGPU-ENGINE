# Learning delivery, game-model feed and health check

Deployed on the Ashen Crypt VPS since 2026-12-13. These three jobs sit around the existing stage service
(`../are-learning-export-stage.*`). None of them changes the learner, the export bridge or the review.

| Job | Unit (timer) | What it does |
|---|---|---|
| `deliver.py` | `are-learning-export-deliver` (hourly) | Uploads each staged 1,500-record batch with its manifest and stream context to the private Hugging Face dataset in one commit. It reads every file back byte for byte at the pinned commit, and only then acknowledges a pending batch through the bridge's own `ack-readback`. Hugging Face first, Google Drive second (`DRIVE_NOT_CONFIGURED` until a Drive credential exists). A batch is never acknowledged without a verified readback. The dataset must be private at upload and at acknowledgement. The stream's manifest inventory is checked at a pinned head with the bridge's `validate_destination_history`, and the commit uses that head as its parent. Only selected batches are read, so a damaged old batch cannot block new ones. |
| `feed_game_models.py` | `are-learning-feed` (daily, max 20 models) | Feeds the game's own authored models to the World Forge Blender queue. Headless Blender exports each FBX/glTF to one self-contained GLB (the queue refuses external textures). Rigged, animated, or morph-target sources are converted to evaluated rest-pose/frame-basis geometry; their submission state records `static_geometry_baked=true` and `bake_mode`, and the temporary GLB name identifies the derived output. This is a derived static view of the authored source, not a new authoring event or animation sample. It checks the review's limits with a margin (vertices per POSITION accessor, indices, GLB bytes, static geometry only) and never submits a file twice. A job the queue failed, or a model whose export keeps failing, is retried twice and then quarantined. The state file is replaced atomically. |
| `health.py` | `are-learning-health` (daily) | Runs the runtime tests on a copy of the real learning DB, warns when no measurement arrived for 3 days and writes `export-receipts/health.json`. |

## Model-format boundary

The feeder accepts `.fbx` and `.glb` sources. Headless Blender imports those sources (FBX or glTF) and exports a self-contained `model.glb`; WorldForge reviews that GLB, not the authoring file. For a rigged/animated/morphing import, Blender resets armatures to rest pose and non-basis shape keys to zero, evaluates the mesh, applies modifiers into a plain mesh, and removes rig/animation data before export. The feed state records this derived representation against the original source hash (`static_geometry_baked=true`, `bake_mode=rest_pose` or `frame_basis`); it does not claim a new authoring operation or preserve animation evidence. Rig-derived outputs are named `.rest-pose.glb`; other animated/morph-basis outputs use `.static-bake.glb`. Repeated `GLB_REVIEW_SIZE_LIMIT` refusals are cached by verified content hash, reason, and engine version, with a source-metadata index to avoid rereading an unchanged oversized file. A changed file, receipt, or engine version is checked again.

This path does not import Blender `.blend` projects or Unity `.prefab` files. The feeder/reviewer does not claim prefab parsing or general Unity scene import support.

## Security
- Units run as the DB owner (`unityarpg`) with `UMask=0077`, `ProtectSystem=strict` and narrow `ReadWritePaths`. The feeder runs without network (`PrivateNetwork=yes`).
- The Hugging Face token is read from a `0600` file (`ARE_HF_TOKEN_FILE`) and is never logged or stored here.
- Paths in the units and scripts are this deployment's; adjust them after reading the actual deployment.

## Tests
```
cd ops/learning-export/delivery/tests
<delivery venv>/bin/python -m unittest test_deliver test_feed_game_models test_health test_learning_pipeline -v
```
- `test_deliver`, `test_feed_game_models` and `test_health` run anywhere. Most tests isolate external services with fixtures; the rest-pose regression additionally builds a real skinned/morph GLB in Blender and checks that the feeder exports static geometry. `learning-feed-blender.yml` installs Blender and runs this regression in CI.
- `test_learning_pipeline` (8) drives the deployed engine and bridge on a temporary copy of the deployed learning DB. Without a deployment it skips, unless `ARE_REQUIRE_DEPLOYMENT=1` (set by `health.py`) makes that a failure. Override the paths with `ARE_LEARNING_DB`, `ARE_ENGINE_PY` and `ARE_BRIDGE_CWD`.

Every rule was first shown by a failing test (red) and then implemented.
