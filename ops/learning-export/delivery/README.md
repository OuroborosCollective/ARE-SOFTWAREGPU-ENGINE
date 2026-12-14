# Learning delivery, game-model feed and health check

Deployed on the Ashen Crypt VPS since 2026-12-13. These three jobs sit around the existing stage service
(`../are-learning-export-stage.*`). None of them changes the learner, the export bridge or the review.

| Job | Unit (timer) | What it does |
|---|---|---|
| `deliver.py` | `are-learning-export-deliver` (hourly) | Uploads each staged 1,500-record batch with its manifest and stream context to the private Hugging Face dataset in one commit. It reads every file back byte for byte at the pinned commit, and only then acknowledges a pending batch through the bridge's own `ack-readback`. Hugging Face first, Google Drive second (`DRIVE_NOT_CONFIGURED` until a Drive credential exists). A batch is never acknowledged without a verified readback. |
| `feed_game_models.py` | `are-learning-feed` (daily, max 20 models) | The learner only learns from completed authoring jobs. This feeds the game's own static models to the World Forge Blender queue: headless Blender exports each FBX/glTF to one self-contained GLB (the queue refuses external textures). It checks the review's limits with a margin (vertices per POSITION accessor, indices, GLB bytes, static geometry only) and never submits a file twice. A job the queue failed is retried twice and then quarantined. |
| `health.py` | `are-learning-health` (daily) | Runs the runtime tests on a copy of the real learning DB, warns when no measurement arrived for 3 days and writes `export-receipts/health.json`. |

## Security
- Units run as the DB owner (`unityarpg`) with `UMask=0077`, `ProtectSystem=strict` and narrow `ReadWritePaths`. The feeder runs without network (`PrivateNetwork=yes`).
- The Hugging Face token is read from a `0600` file (`ARE_HF_TOKEN_FILE`) and is never logged or stored here.
- Paths in the units and scripts are this deployment's; adjust them after reading the actual deployment.

## Tests
```
cd ops/learning-export/delivery/tests
<delivery venv>/bin/python -m unittest test_feed_game_models test_learning_pipeline -v
```
- `test_feed_game_models` (8) runs anywhere. It replaces Blender and the queue, and builds synthetic GLBs for the limit checks.
- `test_learning_pipeline` (8) drives the deployed engine and bridge on a temporary copy of the deployed learning DB. Without a deployment it skips. Override the paths with `ARE_LEARNING_DB`, `ARE_ENGINE_PY` and `ARE_BRIDGE_CWD`.

Every rule was first shown by a failing test (red) and then implemented.
