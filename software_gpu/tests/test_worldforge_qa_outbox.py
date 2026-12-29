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

def synthetic_poisoned_projection(changes):
    # Adversarial *non-export* fixture: imitate an edited production-shaped record
    # only in memory to probe the validation boundary, not a native measurement.
    a=q.admission
    record=Bundle().test_validate()
    record.update(schema=a.SCHEMA,productionRecord=True,status="internal-review-candidate-not-exported",
        origin="owner-internal-reviewed-native")
    baseline,candidate=record["baseline"],record["candidate"]
    candidate["metrics"].update(changes)
    candidate["qualityEvidence"]=a.evidence_labels(candidate["metrics"])
    candidate["validity"]=a.validity(candidate["metrics"],candidate["validity"])
    record["candidateMinusBaseline"]={key:candidate["metrics"][key]-baseline["metrics"][key]
        for key in a.BOUNDS if key not in ("placementTriangleBudget","rendererTriangleBudget")}
    material={"schema":a.SCHEMA,"runProofs":sorted([baseline["runProofSha256"],candidate["runProofSha256"]]),
        "comparisonContextSha256":record["comparisonContextSha256"],"scopeContractSha256":record["scopeContractSha256"],
        "sourceFamilySha256":record["sourceFamilySha256"],"taskKind":record["taskKind"]}
    record["comparisonId"]=a.digest(a.canonical(material))
    return record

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
    def test_poisoned_aggregate_placement_budget_refused_even_when_labels_and_deltas_recomputed(self):
        record=synthetic_poisoned_projection({"placementTriangles":101,"placementBudgetExceeded":False})
        with self.assertRaisesRegex(q.admission.Refusal,"placement budget invariant"):
            q.admission.verify_projection(record)
    def test_all_shared_aggregate_invariants_refuse_direct_promote_and_batch_revalidation(self):
        # Recompute every derived value to isolate cross-field checks rather than
        # relying on stale deltas/labels. No poisoned fixture is written to SQLite.
        cases=(
            ({"meshRenderers":50000,"skinnedExcluded":1},"renderer total invariant"),
            ({"meshRenderersWithMesh":3},"renderer subset invariant"),
            ({"uniqueMeshObjects":0},"renderer subset invariant"),
            ({"missingMeshReferences":1},"renderer diagnostics invariant"),
            ({"rendererBudgetExceeded":3},"renderer diagnostics invariant"),
            ({"noSameObjectEnabledCollider":3},"renderer diagnostics invariant"),
            ({"placementTriangles":101,"placementBudgetExceeded":False},"placement budget invariant"),
            ({"activeEnabledPlacementTriangles":41},"placement budget invariant"),
            ({"activeEnabledMeshRenderers":0},"placement budget invariant"),
            ({"unsupportedTerrains":1},"terrain subset invariant"),
            ({"terrainColliderWarnings":5},"terrain subset invariant"),
            ({"interiorTerrainOverlapPairs":3},"terrain pair invariant"),
            ({"seamSamples":7},"seam sample invariant"),
            ({"seamSamples":1029},"seam sample invariant"),
            ({"verticalMismatchSeams":5},"seam sample invariant"),
            ({"horizontalOffsetSeams":5},"seam sample invariant"),
            ({"cappedSeams":5},"seam sample invariant"),
        )
        q.enable(self.db)
        with v1._connection(self.db) as conn:
            m=q._verify(conn)
        for changes,reason in cases:
            with self.subTest(changes=changes):
                record=synthetic_poisoned_projection(changes)
                record["reviewedOutcome"]="needs-review"
                policy={"schema":"are.worldforge.qa-export-policy.v1","purpose":"private-internal-world-qa-aggregate-export",
                    "destination":"existing-private-learning-dataset/worldforge-qa","ownerApprovalEvidenceSha256":"a"*64,
                    "families":[{"sourceFamilySha256":record["sourceFamilySha256"],"allowlistSha256":record["allowlistSha256"],
                        "scopeContractSha256":record["scopeContractSha256"],"taskKinds":[record["taskKind"]]}]}
                policy_bytes=q.canonical(policy);pin=q.digest(policy_bytes)
                with self.assertRaisesRegex(q.admission.Refusal,reason):
                    q.promote(self.db,q.canonical(record),policy_bytes,pin)
                # Revalidate a fully self-hashed poisoned event in the real batch
                # serializer; it is never inserted, staged, exported or delivered.
                envelope=q.canonical({"protocol":q.EVENT_PROTOCOL,"event_kind":"worldforge_qa_comparison",
                    "aggregate":record,"export_policy_sha256":pin,"owner_export_policy_evidence_sha256":"a"*64})
                row={"event_seq":1,"comparison_id":record["comparisonId"],"event_json":envelope.decode(),
                    "event_sha256":q.digest(envelope)}
                with self.assertRaisesRegex(q.admission.Refusal,reason):
                    q._batch(m,[row],False)
        self.assertEqual(q.status(self.db)["total_qa_events"],0)
        self.assertEqual(q.stage(self.db,self.root/"stage")["status"],"waiting")
        self.assertFalse((self.root/"stage").exists())
    def test_derived_labels_validity_and_delta_require_exact_json_types(self):
        for role,field,value in (
            ("candidate","qualityEvidence",None),
            ("candidate","validity",None),
            ("delta","candidateMinusBaseline",None)):
            record=synthetic_poisoned_projection({})
            if role=="delta":
                record[field]["nodes"]=False  # False == 0 in Python, not in JSON.
            elif field=="validity":
                record[role][field]["physicalCrossingVerified"]=0
            else:
                record[role][field]["footprintAdjacency"]["overlappingBoundsPairs"]=False
            with self.assertRaisesRegex(q.admission.Refusal,"projection mismatch"):
                q.admission.verify_projection(record)
    def test_accepted_label_and_reason_cannot_override_real_threshold(self):
        record=synthetic_poisoned_projection({"placementTriangles":101,"placementBudgetExceeded":True})
        with self.assertRaisesRegex(q.admission.Refusal,"accepted label contradicts"):
            q.admission.verify_projection(record)
        record["reviewedOutcome"]="rejected"
        record["candidate"]["validity"]["staticQaGateFailures"]=[]
        with self.assertRaisesRegex(q.admission.Refusal,"validity projection mismatch"):
            q.admission.verify_projection(record)
    def test_unknown_protocol_refused(self):
        with self.assertRaises(ValueError):bridge.validate_typed_destination_history({"protocol":"unknown"},[])
if __name__=="__main__":unittest.main()
