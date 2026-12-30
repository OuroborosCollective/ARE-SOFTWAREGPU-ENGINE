"""Portable regression tests for deliver.py (review of PR #398, 2026-12-14).

They build synthetic staged batches and replace Hugging Face, the bridge acknowledgement and the destination-history
check, so they run anywhere and never touch the network or a real learning database.
"""
import hashlib
import importlib.util
import json
import shutil
import tempfile
import unittest
from pathlib import Path

DELIVER = Path(__file__).resolve().parents[1] / "deliver.py"
STREAM = "f" * 32


def load():
    spec = importlib.util.spec_from_file_location("are_deliver_portable", DELIVER)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def stage(staging, first, payload=b'{"e":1}\n'):
    staging.mkdir(parents=True, exist_ok=True)
    context = staging / f"{STREAM}.context.json"
    if not context.exists():
        context.write_bytes(b'{"context":1}\n')
    last = first + 1499
    sha = hashlib.sha256(payload).hexdigest()
    batch_id = f"{STREAM}-{first:020d}-{last:020d}-{sha}"
    (staging / f"{batch_id}.jsonl").write_bytes(payload)
    manifest = {"protocol": "are.learning-export-batch.v1", "batch_id": batch_id, "stream_id": STREAM, "sha256": sha,
                "bytes": len(payload), "record_count": 1500, "first_event_seq": first, "last_event_seq": last,
                "context_sha256": hashlib.sha256(context.read_bytes()).hexdigest(),
                "context_bytes": len(context.read_bytes())}
    (staging / f"{batch_id}.manifest.json").write_text(json.dumps(manifest))
    return batch_id, manifest


class FakeHub:
    """A dataset repo in memory: files per revision, visibility, and the commits made against it."""

    def __init__(self, private=True):
        self.private, self.files, self.head, self.commits = private, {}, "0" * 40, []

    def api(self, token):
        hub = self

        class Api:
            def repo_info(self, repo_id, repo_type):
                return type("Info", (), {"private": hub.private, "sha": hub.head})()

            def list_repo_files(self, repo_id, repo_type, revision):
                return sorted(hub.files)

            def create_commit(self, repo_id, repo_type, operations, commit_message, parent_commit=None):
                hub.commits.append(parent_commit)
                if parent_commit != hub.head:
                    raise RuntimeError("HEAD_MOVED")
                for op in operations:
                    hub.files[op.path_in_repo] = Path(op.path_or_fileobj).read_bytes()
                hub.head = hashlib.sha1(str(len(hub.commits)).encode()).hexdigest()
                return type("Commit", (), {"oid": hub.head})()
        return Api()

    def download(self, repo, name, repo_type, revision, token, local_dir):
        path = Path(local_dir) / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(self.files[name])
        return str(path)


class Deliver(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="are-deliver-test-"))
        self.d = load()
        self.d.STAGING, self.d.RECEIPTS = self.tmp / "staging", self.tmp / "receipts"
        self.d.TOKEN = self.tmp / "token"
        self.d.TOKEN.write_text("hf_test")
        self.states, self.acked, self.uploads = {}, [], []
        self.d.batch_states = lambda: self.states
        self.d.destination_history = lambda manifest, inventory: {"same_batch_present": False}

        def fake_ack(manifest, delivery):
            if not delivery["still_private"]():
                raise RuntimeError("DESTINATION_NOT_PRIVATE")
            self.acked.append(manifest["batch_id"])
            return {"ok": True}
        self.d.acknowledge = fake_ack

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def fake_target(self):
        def target(manifest, files, workdir):
            self.uploads.append(manifest["batch_id"])
            return {"target": "huggingface", "revision": "a" * 40, "uri": {r: "u" for r in files},
                    "readback": dict(files), "still_private": lambda: True}
        return target

    def use_hub(self, hub):
        self.d.HfApi, self.d.hf_hub_download = hub.api, hub.download

    # -- finding 1: a damaged completed batch must not block newer pending ones ----------------------------------------
    def test_typed_partition_and_fixture_refusal_before_authentication(self):
        manifest={"protocol":"are.worldforge.qa-export-batch.v1","stream_id":STREAM,"fixture_only":False}
        self.assertEqual(self.d.remote_base(manifest),"worldforge-qa/data/"+STREAM)
        self.assertEqual(self.d.remote_base({"protocol":"are.learning-export-batch.v1","stream_id":STREAM}),"data/"+STREAM)
        self.d.TOKEN=self.tmp/"does-not-exist"
        for invalid in (dict(manifest,fixture_only=True),dict(manifest,protocol="are.worldforge.qa-test-export-batch.v1")):
            with self.assertRaises(ValueError):
                self.d.to_huggingface(invalid,{},self.tmp,lease_check=lambda:None)
        with self.assertRaisesRegex(ValueError,"QA_LEASE_REQUIRED"):
            self.d.to_huggingface(manifest,{},self.tmp)

    def test_a_damaged_completed_batch_does_not_block_a_newer_pending_batch(self):
        old, _ = stage(self.d.STAGING, 1)
        new, _ = stage(self.d.STAGING, 1501, b'{"e":2}\n')
        self.states.update({old: "acked", new: "pending"})
        (self.d.STAGING / f"{old}.jsonl").write_bytes(b"damaged\n")
        self.d.targets = lambda: (self.fake_target(),)
        self.assertEqual(0, self.d.main([]))
        self.assertEqual([new], self.uploads)
        self.assertEqual([new], self.acked)

    def test_a_damaged_pending_batch_is_refused_and_the_others_still_go(self):
        bad, _ = stage(self.d.STAGING, 1)
        good, _ = stage(self.d.STAGING, 1501, b'{"e":2}\n')
        self.states.update({bad: "pending", good: "pending"})
        (self.d.STAGING / f"{bad}.jsonl").write_bytes(b"damaged\n")
        self.d.targets = lambda: (self.fake_target(),)
        self.assertEqual(1, self.d.main([]), "A refused batch makes the run fail")
        self.assertEqual([good], self.uploads, "The damaged batch is never uploaded")
        self.assertFalse((self.d.RECEIPTS / f"{bad}.json").exists())

    # -- finding 3: private destination, checked before upload and again at acknowledgement ----------------------------
    def test_nothing_is_uploaded_to_a_dataset_that_is_not_private(self):
        hub = FakeHub(private=False)
        self.use_hub(hub)
        _, manifest = stage(self.d.STAGING, 1)
        files = self.d.staged_files(manifest["batch_id"])
        with self.assertRaisesRegex(RuntimeError, "HF_DATASET_NOT_PRIVATE"):
            self.d.to_huggingface(manifest, files, self.tmp / "work")
        self.assertEqual({}, hub.files)

    def test_a_dataset_made_public_after_upload_keeps_the_batch_pending(self):
        hub = FakeHub()
        self.use_hub(hub)
        batch, _ = stage(self.d.STAGING, 1)
        self.states[batch] = "pending"
        real_upload = self.d.to_huggingface

        def upload_then_publish(manifest, files, workdir):
            delivery = real_upload(manifest, files, workdir)
            hub.private = False
            return delivery
        self.d.targets = lambda: (upload_then_publish,)
        self.assertEqual(1, self.d.main([]))
        self.assertEqual([], self.acked)
        self.assertFalse((self.d.RECEIPTS / f"{batch}.json").exists(), "No receipt: the next run tries again")

    # -- finding 2: destination history at a pinned head, compare-and-swap, reuse of matching bytes --------------------
    def test_the_commit_is_made_against_the_head_whose_inventory_was_checked(self):
        hub = FakeHub()
        self.use_hub(hub)
        seen = []
        self.d.destination_history = lambda manifest, inventory: seen.append(inventory) or {"same_batch_present": False}
        _, first = stage(self.d.STAGING, 1)
        self.d.to_huggingface(first, self.d.staged_files(first["batch_id"]), self.tmp / "w1")
        head_after_first = hub.head
        _, second = stage(self.d.STAGING, 1501, b'{"e":2}\n')
        self.d.to_huggingface(second, self.d.staged_files(second["batch_id"]), self.tmp / "w2")
        self.assertEqual(["0" * 40, head_after_first], hub.commits, "Each commit names the head it was checked against")
        self.assertEqual([], seen[0], "Empty destination")
        self.assertEqual([first], seen[1], "The second batch is checked against the first batch's manifest")

    def test_a_conflicting_destination_history_stops_the_upload(self):
        hub = FakeHub()
        self.use_hub(hub)

        def conflict(manifest, inventory):
            raise ValueError("EXPORT_REMOTE_EVENT_ID_CONFLICT")
        self.d.destination_history = conflict
        _, manifest = stage(self.d.STAGING, 1)
        with self.assertRaisesRegex(ValueError, "EXPORT_REMOTE_EVENT_ID_CONFLICT"):
            self.d.to_huggingface(manifest, self.d.staged_files(manifest["batch_id"]), self.tmp / "w")
        self.assertEqual([], hub.commits)

    def test_a_batch_already_at_the_destination_is_reused_without_a_new_commit(self):
        hub = FakeHub()
        self.use_hub(hub)
        _, manifest = stage(self.d.STAGING, 1)
        files = self.d.staged_files(manifest["batch_id"])
        self.d.to_huggingface(manifest, files, self.tmp / "w1")
        self.d.destination_history = lambda manifest, inventory: {"same_batch_present": True}
        delivery = self.d.to_huggingface(manifest, files, self.tmp / "w2")
        self.assertEqual(1, len(hub.commits), "No second commit")
        self.assertEqual(hub.head, delivery["revision"])


if __name__ == "__main__":
    unittest.main()
