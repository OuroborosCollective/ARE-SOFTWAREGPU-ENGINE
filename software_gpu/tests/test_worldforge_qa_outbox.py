"""Actual SQLite migration of *only synthetic test protocol rows*, no live data/network."""
import copy,json,sqlite3,tempfile,unittest,os
from contextlib import closing
from pathlib import Path
from unittest.mock import patch
from software_gpu.learning import LocalLearner
from software_gpu.training import learning_export as v1, worldforge_qa_outbox as q, export_lease as leases, export_bridge as bridge
from software_gpu.tests.test_worldforge_qa_admission import Bundle
from software_gpu.tests.test_learning_export import FIXTURE_ROW,SAMPLE_INSERT

def legacy_state(path):
    with closing(sqlite3.connect(path)) as c:
        sql=c.execute("SELECT name,type,sql FROM sqlite_master WHERE name LIKE 'are_learning_export_%' OR name IN ('samples','models') ORDER BY name").fetchall()
        tables={name:c.execute('SELECT * FROM "'+name+'" ORDER BY rowid').fetchall() for name,kind,ddl in sql if kind=="table"}
        return sql,tables,c.execute("PRAGMA application_id").fetchone(),c.execute("PRAGMA user_version").fetchone()

class OutboxTests(unittest.TestCase):
    def setUp(self):
        t=tempfile.TemporaryDirectory(prefix="are-qa-migration-fixture-")
        self.addCleanup(t.cleanup); self.root=Path(t.name);self.db=self.root/"learning.sqlite3";self.lease=self.root/"lease.sqlite3"
        e=patch.dict(os.environ,{"ARE_LEARNING_DB":"off","XDG_STATE_HOME":str(self.root/"state")});e.start();self.addCleanup(e.stop)
        self.learner=LocalLearner(self.db);v1.enable_capture(self.db)
    def insert_legacy(self,count):
        with closing(sqlite3.connect(self.db)) as c,c:
            c.execute("INSERT OR IGNORE INTO models(scope,runs,pairs,reference_ns,candidate_ns,log_gain,recent_wins,blocked) VALUES(?,1,0,100,NULL,NULL,0,0)",(FIXTURE_ROW[0],))
            c.executemany(SAMPLE_INSERT,(FIXTURE_ROW for _ in range(count)))
    def test_existing_ack_pending_lease_and_replay_unchanged(self):
        self.insert_legacy(6000)
        first=v1.prepare_batch(self.db)
        v1.acknowledge_batch(self.db,first.batch_id,first.sha256,{"readback_verified":True,"sha256":first.sha256,"target":"test_protocol_fixture","uri":"test-only://batch/"+first.batch_id})
        pending=v1.prepare_batch(self.db);self.assertIsNotNone(pending)
        lease=leases.lease(self.db,self.lease,pending.batch_id,action="claim");self.assertTrue(lease["acquired"])
        state=legacy_state(self.db);stats=v1.export_status(self.db)
        q._enable(self.db,fixture=True)
        self.assertEqual(state,legacy_state(self.db));self.assertEqual(stats,v1.export_status(self.db))
        r=Bundle().test_validate();a=q._insert_fixture(self.db,r);b=q._insert_fixture(self.db,r)
        self.assertEqual(a["comparison_id"],b["comparison_id"]);self.assertEqual(b["status"],"deduplicated")
        s=q.stage(self.db,self.root/"stage",_fixture=True);s2=q.stage(self.db,self.root/"stage",_fixture=True)
        self.assertEqual(s,s2);f={k:Path(v) for k,v in s["files"].items()}
        manifest=json.loads(f["manifest"].read_bytes())
        self.assertTrue(manifest["fixture_only"])
        self.assertEqual(f["manifest"].parent.name,"worldforge-qa-fixture-v1")
        with self.assertRaises(ValueError):bridge.validate_typed_destination_history(manifest,[])
        with self.assertRaises(ValueError):q.validate_staged(self.db,self.root/"stage",manifest["batch_id"])
        qa_lease=leases.lease(self.db,self.lease,manifest["batch_id"],action="claim",lane="worldforge-qa",_fixture=True)
        self.assertTrue(qa_lease["acquired"])
        self.assertNotEqual(lease["stream_id"],qa_lease["stream_id"])
        self.assertTrue(leases.lease(self.db,self.lease,pending.batch_id,action="check",token=lease["token"])["owned"])
        wrong=self.root/"wrong.jsonl";wrong.write_bytes(b"fixture mismatch")
        with self.assertRaises(ValueError):q._ack_fixture_readback(self.db,manifest["batch_id"],wrong,f["context"])
        q._ack_fixture_readback(self.db,manifest["batch_id"],f["batch"],f["context"])
        self.assertEqual(state,legacy_state(self.db));self.assertEqual(stats,v1.export_status(self.db))
        self.assertEqual(pending,v1.prepare_batch(self.db))
    def test_production_no_fixture_and_empty_opt_in(self):
        a=q.enable(self.db);self.assertEqual(a,q.enable(self.db))
        self.assertEqual(q.stage(self.db,self.root/"stage")["status"],"waiting")
        with self.assertRaises(ValueError):q._insert_fixture(self.db,Bundle().test_validate())
        with self.assertRaises(ValueError):q.promote(self.db,q.canonical(Bundle().test_validate()),b"{}",q.digest(b"{}"))
        self.assertFalse((self.root/"stage").exists())
    def test_receipt_route_requires_exact_same_private_dataset_partition_and_revision(self):
        stream="f"*32;batch=stream+"-1-1-"+"e"*16;rev="a"*40
        base=f"https://huggingface.co/datasets/Thorsu/are-softwaregpu-learning/blob/{rev}/worldforge-qa/data/{stream}/"
        q.validate_receipt_route(stream,batch,"huggingface",base+batch+".jsonl",rev,base+stream+".context.json",rev,base+batch+".manifest.json",rev)
        for target,uri,context_revision in (
            ("google_drive",base+batch+".jsonl",rev),
            ("huggingface",base.replace("Thorsu","another")+batch+".jsonl",rev),
            ("huggingface",base.replace("worldforge-qa/","")+batch+".jsonl",rev),
            ("huggingface",base+batch+".jsonl","b"*40)):
            with self.assertRaises(ValueError):
                q.validate_receipt_route(stream,batch,target,uri,rev,base+stream+".context.json",context_revision,base+batch+".manifest.json",rev)
    def test_unknown_protocol_refused(self):
        with self.assertRaises(ValueError):bridge.validate_typed_destination_history({"protocol":"unknown"},[])
if __name__=="__main__":unittest.main()
