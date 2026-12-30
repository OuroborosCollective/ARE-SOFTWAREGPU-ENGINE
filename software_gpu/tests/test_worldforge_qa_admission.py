"""Synthetic-only validation tests. No test fixture becomes a production learning record."""
import copy,json,os,sys,tempfile,unittest
from pathlib import Path
from software_gpu.training import worldforge_qa_admission as q

def h(text):return q.digest(text.encode())
def rev(text):return h(text)[:40]
PRIVATE="SYNTHETIC_PRIVATE_PATH_DO_NOT_EXPORT"
def audit(baseline):
    m={k:0 for k in q.BOUNDS}
    m.update(nodes=20,meshRenderers=2,meshRenderersWithMesh=2,activeEnabledMeshRenderers=2,
        uniqueMeshObjects=1,placementTriangles=50 if baseline else 40,activeEnabledPlacementTriangles=50 if baseline else 40,
        placementTriangleBudget=100,rendererTriangleBudget=100,
        terrainCount=4,eligibleTerrainCount=4,seamPairs=4,seamSamples=100,
        verticalMismatchSeams=1 if baseline else 0)
    return dict(schema="worldforge.scene-audit.v1",scenePath=PRIVATE,scope=PRIVATE,
        geometrySemantics=PRIVATE,seamSemantics=PRIVATE,**m,placementBudgetExceeded=False,
        heightToleranceMetres=.05,adjacencyToleranceMetres=.05,
        worstRenderers=[{"hierarchy":PRIVATE,"meshGuid":PRIVATE},{"meshAssetPath":PRIVATE}],
        worstSeams=[{"terrainA":PRIVATE} for _ in range(4)],
        diagnosticExamples=[{"kind":PRIVATE,"hierarchy":PRIVATE}],
        omittedRendererRows=0,omittedSeamRows=0,omittedDiagnosticExamples=0)
class Bundle:
    def __init__(self):
        self.allow={"schema":"are.worldforge.owned-inputs.v1","purpose":"internal-aggregate-qa-only",
            "ownerApprovalEvidenceSha256":h("synthetic-rights-evidence"),
            "entries":[dict(assetSha256=h("synthetic-original-A"),provenanceEvidenceSha256=h("synthetic-provenance-A"),
                rightsBasis="owner-created-original",aggregateQaPermitted=True),
                dict(assetSha256=h("synthetic-original-B"),provenanceEvidenceSha256=h("synthetic-provenance-B"),
                rightsBasis="owner-created-procedural",aggregateQaPermitted=True)]}
        self.ad={"schema":"are.worldforge.qa-admission.v1","purpose":"internal-reviewed-candidate","evidenceMode":"synthetic-test",
            "approvalEvidenceSha256":h("synthetic-review"),"comparisonContextSha256":h("synthetic-context"),
            "scopeContractSha256":h("synthetic-contract"),"sourceFamilySha256":h("synthetic-family"),
            "taskKind":"terrain-seam","reviewedOutcome":"accepted-static-qa","reviewEvidenceSha256":h("synthetic-review-evidence")}
        self.rows={}
        for role in ("baseline","candidate"):
            a=audit(role=="baseline")
            inv=dict(schema="are.worldforge.owned-inventory.v1",sourceRevision=rev(role),
                sourceManifestSha256=h(role+"synthetic-source"),completeDependencyInventorySha256=h(role+"synthetic-inventory-evidence"),
                complete=True,origin="owner-internal",customerDataExcluded=True,thirdPartyAssetsExcluded=True,
                assetDigests=[h("synthetic-original-A")]+([h("synthetic-original-B")] if role=="candidate" else []))
            n=dict(phase="real-import-snapshot-and-scene-build",unityVersion="6000.7.1f1",
                scene=PRIVATE,assetPath=PRIVATE)
            proof=dict(schema="are.worldforge.native-qa-run-proof.v1",actualNativeExecution=False,fixture=True,
                nativeExecutionCompleted=True,nativeLogSha256=h(role+"synthetic-log"),
                nativeTestReceiptSha256=h(role+"synthetic-tests"),runIdentitySha256=h(role+"synthetic-run"),
                comparisonContextSha256=self.ad["comparisonContextSha256"],scopeContractSha256=self.ad["scopeContractSha256"],
                sourceFamilySha256=self.ad["sourceFamilySha256"],unityVersion="6000.7.1f1",nativeExitCode=0,nativeTestsPassed=True,
                sceneAuditComplete=True,evidenceReviewed=True,frameEvidencePresent=False,traversalEvidencePresent=False)
            self.rows[role]=dict(audit=a,native=n,proof=proof,inventory=inv)
        self.reseal()
    def reseal(self):
        allow=q.canonical(self.allow)
        self.ad["allowlistSha256"]=q.digest(allow)
        for role,v in self.rows.items():
            a,n,p,inv=(v[k] for k in ("audit","native","proof","inventory"))
            n["sceneAuditSha256"]=q.digest(q.canonical(a))
            for source,dest in (("sceneAuditPlacementTriangles","placementTriangles"),("sceneAuditEligibleTerrains","eligibleTerrainCount"),
                        ("sceneAuditPairs","seamPairs"),("sceneAuditSamples","seamSamples"),
                        ("sceneAuditHeightMismatches","verticalMismatchSeams"),("sceneAuditOffsetSeams","horizontalOffsetSeams")):
                n[source]=a[dest]
            p["sourceRevision"]=inv["sourceRevision"];p["sourceManifestSha256"]=inv["sourceManifestSha256"]
            for field,key in (("auditSha256","audit"),("nativeReceiptSha256","native"),("inventorySha256","inventory")):
                p[field]=q.digest(q.canonical(v[key]))
            self.ad[role]={field:q.digest(q.canonical(v[key])) for field,key in
                (("auditSha256","audit"),("nativeReceiptSha256","native"),("runProofSha256","proof"),("inventorySha256","inventory"))}
    def args(self):
        a,b=q.canonical(self.allow),q.canonical(self.ad)
        return dict(allowlist_bytes=a,allowlist_pin=q.digest(a),admission_bytes=b,admission_pin=q.digest(b),
            baseline={k:q.canonical(v) for k,v in self.rows["baseline"].items()},
            candidate={k:q.canonical(v) for k,v in self.rows["candidate"].items()})
    def test_validate(self):return q._validate_pair(**self.args(),test_only=True)

class AdmissionTests(unittest.TestCase):
    def assertRefused(self,b,message,reseal=True):
        if reseal:b.reseal()
        with self.assertRaisesRegex(q.Refusal,message):b.test_validate()

    def test_production_rejects_all_explicit_synthetic_evidence(self):
        b=Bundle()
        with self.assertRaisesRegex(q.Refusal,"actual native"):q.admit(**b.args())

    def test_fixed_projection_and_grouping_test_record_cannot_be_written(self):
        b=Bundle();r=b.test_validate()
        self.assertEqual(r["schema"],q.TEST_SCHEMA)
        self.assertFalse(r["productionRecord"]);self.assertFalse(r["exportEligible"])
        self.assertNotIn(PRIVATE,q.canonical(r).decode())
        self.assertEqual(r["candidateMinusBaseline"]["placementTriangles"],-10)
        self.assertEqual(r["baseline"]["qualityEvidence"]["worldYHeight"]["status"],"sampled-discontinuity")
        self.assertEqual(r["candidate"]["qualityEvidence"]["terrainHoles"],"unknown-not-measured")
        self.assertEqual(r["candidate"]["qualityEvidence"]["physicalCrossing"],"not-measured")
        self.assertEqual(r["candidate"]["qualityEvidence"]["intentionalGapOrBridge"],"not-classified-no-fill-recommendation")
        self.assertIsNone(r["renderedFrameMetrics"]);self.assertIsNone(r["physicalTraversalMetrics"])
        self.assertEqual(r["holdoutGroupSha256"],r["sourceFamilySha256"])
        self.assertFalse(r["baseline"]["validity"]["staticQaGatePassed"])
        self.assertTrue(r["candidate"]["validity"]["staticQaGatePassed"])
        with tempfile.TemporaryDirectory() as d:
            with self.assertRaises(q.Refusal):q.write_record(d,r)
            self.assertEqual(list(Path(d).iterdir()),[])

    def test_duplicate_nonfinite_or_excessive_json_rejected(self):
        for raw in (b'{"x":1,"x":2}',b'{"x":NaN}',b'{"x":Infinity}',b"\xff"):
            with self.assertRaises(q.Refusal):q.parse(raw)
        with self.assertRaises(q.Refusal):q.parse(b" "*(q.MAX_BYTES+1))
        with self.assertRaises(q.Refusal):q.finite(10**1000,0,10,"huge")

    def test_unapproved_asset_and_uncertain_rights_rejected(self):
        b=Bundle();b.rows["candidate"]["inventory"]["assetDigests"].append(h("synthetic-unapproved"))
        self.assertRefused(b,"unapproved")
        b=Bundle();b.rows["candidate"]["inventory"]["thirdPartyAssetsExcluded"]=False
        self.assertRefused(b,"non-owner")
        b=Bundle();b.allow["entries"][0]["rightsBasis"]="unknown-license"
        self.assertRefused(b,"rights basis")
        b=Bundle();b.rows["candidate"]["inventory"]["complete"]=False
        self.assertRefused(b,"incomplete")

    def test_hash_mismatch_and_unpinned_allowlist_rejected(self):
        b=Bundle();b.rows["candidate"]["audit"]["scenePath"]="synthetic-changed"
        self.assertRefused(b,"hash mismatch",reseal=False)
        b=Bundle();args=b.args();args["allowlist_pin"]=h("wrong")
        with self.assertRaises(q.Refusal):q._validate_pair(**args,test_only=True)
        args=b.args();args["admission_pin"]=h("wrong")
        with self.assertRaises(q.Refusal):q._validate_pair(**args,test_only=True)

    def test_native_receipt_counter_mismatch_even_when_hash_bound(self):
        b=Bundle();v=b.rows["candidate"];v["native"]["sceneAuditPairs"]=99
        v["proof"]["nativeReceiptSha256"]=q.digest(q.canonical(v["native"]))
        b.ad["candidate"]["nativeReceiptSha256"]=v["proof"]["nativeReceiptSha256"]
        b.ad["candidate"]["runProofSha256"]=q.digest(q.canonical(v["proof"]))
        self.assertRefused(b,"native summary",reseal=False)

    def test_pair_context_budget_and_impossible_samples_refused(self):
        b=Bundle();b.rows["candidate"]["proof"]["comparisonContextSha256"]=h("other")
        self.assertRefused(b,"pair context")
        b=Bundle();b.rows["candidate"]["audit"]["heightToleranceMetres"]=.1
        self.assertRefused(b,"budget/tolerance")
        b=Bundle();b.rows["candidate"]["audit"]["seamSamples"]=5000
        self.assertRefused(b,"seam sample invariant")
        b=Bundle();b.rows["candidate"]["proof"]["runIdentitySha256"]=b.rows["baseline"]["proof"]["runIdentitySha256"]
        self.assertRefused(b,"duplicate native run")

    def test_over_budget_is_negative_not_accepted(self):
        b=Bundle();b.rows["candidate"]["audit"]["placementTriangles"]=105
        b.rows["candidate"]["audit"]["placementBudgetExceeded"]=True
        self.assertRefused(b,"accepted label contradicts")
        b.ad["reviewedOutcome"]="rejected";b.reseal()
        r=b.test_validate()
        self.assertFalse(r["candidate"]["validity"]["staticQaGatePassed"])
        self.assertIn("placementBudgetExceeded",r["candidate"]["validity"]["staticQaGateFailures"])
        self.assertEqual(r["reviewedOutcome"],"rejected")

    def test_intentional_gap_and_frame_crossing_claims_fail_closed(self):
        b=Bundle();b.ad["taskKind"]="intentional-gap-bridge"
        self.assertRefused(b,"physical support")
        b.ad["reviewedOutcome"]="needs-review";b.reseal()
        r=b.test_validate();self.assertIsNone(r["automaticRepairRecommendation"])
        for field in ("frameEvidencePresent","traversalEvidencePresent"):
            b=Bundle();b.rows["candidate"]["proof"][field]=True
            self.assertRefused(b,"separate authentic measurement")

    def test_terrain_seam_positive_cannot_remove_the_measured_seam(self):
        b=Bundle()
        before=b.rows["baseline"]["audit"]
        before.update(terrainCount=2,eligibleTerrainCount=2,seamPairs=1,seamSamples=25,
            verticalMismatchSeams=1,worstSeams=[{"terrainA":PRIVATE}])
        after=b.rows["candidate"]["audit"]
        after.update(terrainCount=1,eligibleTerrainCount=1,seamPairs=0,seamSamples=0,
            verticalMismatchSeams=0,worstSeams=[])
        # Re-seal the complete audit, native summary and proof chain. The
        # generic static gate is valid for one tile, but not a positive seam fix.
        self.assertRefused(b,"terrain seam coverage")
        b.ad["reviewedOutcome"]="needs-review";b.reseal()
        r=b.test_validate()
        self.assertTrue(r["candidate"]["validity"]["staticQaGatePassed"])
        self.assertEqual(r["candidate"]["qualityEvidence"]["worldYHeight"]["status"],"unknown-no-sampled-pairs")
        b.ad.update(taskKind="scene-layout",reviewedOutcome="accepted-static-qa");b.reseal()
        self.assertTrue(b.test_validate()["candidate"]["validity"]["staticQaGatePassed"])

    def test_positive_seam_requires_comparable_uncapped_coverage(self):
        for changes in ({"seamSamples":99},{"cappedSeams":1},{"terrainCount":5,"eligibleTerrainCount":5},
                        {"seamPairs":3,"worstSeams":[{"terrainA":PRIVATE}]*3}):
            with self.subTest(changes=changes):
                b=Bundle();b.rows["candidate"]["audit"].update(changes)
                self.assertRefused(b,"terrain seam coverage")
        b=Bundle()
        b.rows["baseline"]["audit"]["cappedSeams"]=1
        self.assertRefused(b,"terrain seam coverage")
        b=Bundle();self.assertEqual(b.test_validate()["reviewedOutcome"],"accepted-static-qa")

    def test_seam_coverage_rechecked_in_projection_and_batch(self):
        # Only a synthetic, in-memory adversarial production-shaped envelope.
        # It is never a native result/production observation and never inserted.
        from software_gpu.training import worldforge_qa_outbox as outbox
        record=Bundle().test_validate()
        record.update(schema=q.SCHEMA,productionRecord=True,status="internal-review-candidate-not-exported",
            origin="owner-internal-reviewed-native")
        a,b=record["baseline"],record["candidate"]
        b["metrics"].update(terrainCount=1,eligibleTerrainCount=1,seamPairs=0,seamSamples=0)
        b["qualityEvidence"]=q.evidence_labels(b["metrics"])
        b["validity"]=q.validity(b["metrics"],b["validity"])
        record["candidateMinusBaseline"]={k:b["metrics"][k]-a["metrics"][k] for k in q.BOUNDS
            if k not in ("placementTriangleBudget","rendererTriangleBudget")}
        record["comparisonId"]=q.digest(q.canonical({"schema":q.SCHEMA,
            "runProofs":sorted([a["runProofSha256"],b["runProofSha256"]]),
            "comparisonContextSha256":record["comparisonContextSha256"],
            "scopeContractSha256":record["scopeContractSha256"],
            "sourceFamilySha256":record["sourceFamilySha256"],"taskKind":record["taskKind"]}))
        with self.assertRaisesRegex(q.Refusal,"terrain seam coverage"):
            q.verify_projection(record)
        envelope=q.canonical({"protocol":outbox.EVENT_PROTOCOL,"event_kind":"worldforge_qa_comparison",
            "aggregate":record,"export_policy_sha256":h("synthetic-policy"),"owner_export_policy_evidence_sha256":h("synthetic-evidence")})
        row={"event_seq":1,"comparison_id":record["comparisonId"],"event_json":envelope.decode(),"event_sha256":q.digest(envelope)}
        with self.assertRaisesRegex(q.Refusal,"terrain seam coverage"):
            outbox._batch({"context_json":"{}"},[row],False)
        # Production promotion must fail before attempting any DB access.
        with tempfile.TemporaryDirectory() as d:
            db=Path(d)/"must-not-be-created.sqlite3"
            with self.assertRaisesRegex(q.Refusal,"terrain seam coverage"):
                outbox.promote(db,q.canonical(record),b"{}",h("{}"))
            self.assertFalse(db.exists())

    def test_windows_stat_compatibility_and_same_source_change_checks(self):
        # Synthetic metadata tuple exercises the known CPython Windows API
        # discrepancy; actual-file assertion and diagnostic below test this host.
        path=(11,22,33,44,55,55)
        fd=(11,22,33,44,66,55)
        self.assertTrue(q._same_file_across_views(path,fd,windows=True))
        self.assertFalse(q._same_file_across_views(path,fd,windows=False))
        for index in (0,1,2,3,5):
            wrong=list(fd);wrong[index]+=1
            self.assertFalse(q._same_file_across_views(path,tuple(wrong),windows=True))
        self.assertFalse(q._same_file_across_views(path,fd[:5]+(None,),windows=True))
        self.assertFalse(q._same_file_across_views(path[:5]+(None,),fd[:5]+(None,),windows=True))
        # Same-source comparisons retain ctime; the real mutation test also
        # exercises the descriptor + canonical path checks after reading.
        self.assertNotEqual(fd,fd[:4]+(67,)+fd[5:])
        with tempfile.TemporaryDirectory() as d:
            p=Path(d).resolve()/"synthetic-stat.json"
            p.write_bytes(b"first");p.write_bytes(b"second")
            by_path=q._file_identity(p.lstat())
            with p.open("rb") as handle:
                by_fd=q._file_identity(os.fstat(handle.fileno()))
            # No file paths, file ids, timestamps, or data in diagnostic output.
            print("verified-view-diagnostic",sys.version_info[:3],os.name,
                "same-core",by_path[:4]==by_fd[:4],"same-ctime",by_path[4]==by_fd[4],
                "has-birthtime",by_path[5] is not None and by_fd[5] is not None,
                "same-birthtime",by_path[5]==by_fd[5])
            self.assertTrue(q._same_file_across_views(by_path,by_fd,windows=os.name=="nt"))
            self.assertEqual(q.read_file(p),b"second")

    def test_verified_input_native_and_portable_fallback_refuse_link_and_mutation(self):
        # Actual temporary files, no fake filesystem. Force the Windows-style
        # absence of O_NOFOLLOW once on every OS while keeping all identity checks.
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve();p=root/"synthetic.json";p.write_bytes(b'{"fixture":true}')
            link=root/"linked.json";link.symlink_to(p)
            inner=root/"inner";inner.mkdir();actual=inner/"test.json";actual.write_bytes(b"fixture")
            junction=root/"linked-parent";junction.symlink_to(inner,target_is_directory=True)
            original=q._NOFOLLOW
            try:
                for flag in (original,0):
                    q._NOFOLLOW=flag
                    self.assertEqual(q.read_file(p),b'{"fixture":true}')
                    with self.assertRaises(q.Refusal):q.read_file(link)
                    with self.assertRaises(q.Refusal):q.read_file(junction/"test.json")
                    with self.assertRaises(q.Refusal):q.read_file(inner)
                    with self.assertRaises(q.Refusal):
                        with q._open_verified_file(p,q.MAX_BYTES) as (handle,size):
                            self.assertEqual(handle.read(1),b"{")
                            p.write_bytes(b"changed longer fixture than before")
                    p.write_bytes(b'{"fixture":true}')
            finally:q._NOFOLLOW=original

    def test_content_addressed_dedupe_and_inverse_pair_conflict_test_bytes_only(self):
        b=Bundle();r=b.test_validate();again=b.test_validate()
        self.assertEqual(q.canonical(r),q.canonical(again))
        b.rows["baseline"],b.rows["candidate"]=b.rows["candidate"],b.rows["baseline"]
        b.ad["reviewedOutcome"]="needs-review";b.reseal()
        inverse=b.test_validate()
        self.assertEqual(r["comparisonId"],inverse["comparisonId"])
        with tempfile.TemporaryDirectory() as d:
            d=Path(d).resolve()
            status,path=q._publish_bytes(d,r["comparisonId"],q.canonical(r))
            self.assertEqual(status,"written-exclusive-file")
            self.assertEqual(q._publish_bytes(d,again["comparisonId"],q.canonical(again))[0],"deduplicated")
            with self.assertRaisesRegex(q.Refusal,"different bytes"):
                q._publish_bytes(d,inverse["comparisonId"],q.canonical(inverse))
            self.assertEqual(q.parse(path.read_bytes())["schema"],q.TEST_SCHEMA)
            self.assertFalse(q.parse(path.read_bytes())["exportEligible"])

if __name__=="__main__":unittest.main(verbosity=2)
