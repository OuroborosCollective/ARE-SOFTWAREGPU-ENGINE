"""Synthetic scratch feeder gate tests; no real asset, feed queue, learner, export or training."""
import tempfile,unittest
from pathlib import Path
from software_gpu.training.worldforge_qa_admission import canonical,digest,Refusal
from software_gpu.training import owned_feed_gate as g

class GateTests(unittest.TestCase):
    def manifest(self,source):
        d={"schema":"are.worldforge.owned-feed-inputs.v1","purpose":"internal-static-geometry-render-learning-aggregate-only",
            "ownerApprovalEvidenceSha256":digest(b"synthetic owner evidence"),
            "entries":[dict(assetSha256=digest(source),provenanceEvidenceSha256=digest(b"synthetic provenance"),
                rightsBasis="owner-created-original",geometryReviewPermitted=True,aggregateLearningExportPermitted=True)]}
        return canonical(d)
    def test_exact_content_not_directory_and_mutation_revokes(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve();good=root/"synthetic-owner.fbx";good.write_bytes(b"synthetic approved source")
            bad=root/"synthetic-unknown.fbx";bad.write_bytes(b"synthetic unknown source")
            manifest=self.manifest(good.read_bytes());pin=digest(manifest)
            yes=g.check_source(good,root,manifest,pin)
            self.assertTrue(yes["approved"])
            no=g.check_source(bad,root,manifest,pin)
            self.assertFalse(no["approved"]);self.assertIsNone(no["sourceSha256"])
            good.write_bytes(b"some changed synthetic bytes")
            self.assertFalse(g.check_source(good,root,manifest,pin)["approved"])
    def test_symlink_wrong_scope_unpinned_or_unapproved_refused(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve();p=root/"synthetic.fbx";p.write_bytes(b"synthetic")
            m=self.manifest(p.read_bytes());link=root/"linked.fbx";link.symlink_to(p)
            with self.assertRaises(Refusal):g.check_source(link,root,m,digest(m))
            with self.assertRaises(Refusal):g.check_source(p,root,m,"0"*64)
            with self.assertRaises(Refusal):g.approved_sources(canonical({"schema":"are.worldforge.owned-inputs.v1"}),digest(canonical({"schema":"are.worldforge.owned-inputs.v1"})))
    def test_derived_binding_requires_approved_parent_and_exact_reviewed_recipe(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d).resolve();p=root/"synthetic.fbx";p.write_bytes(b"synthetic")
            m=self.manifest(p.read_bytes());yes=g.check_source(p,root,m,digest(m))
            recipe=digest(b"synthetic recipe")
            result=g.derivative_binding(parent_result=yes,derivative_sha256=digest(b"synthetic reduced"),recipe_sha256=recipe,reviewed_recipe_pin=recipe)
            self.assertFalse(result["exportEligible"])
            self.assertEqual(result["parentSha256"],yes["sourceSha256"])
            with self.assertRaises(Refusal):g.derivative_binding(parent_result=yes,derivative_sha256=digest(b"synthetic reduced"),
                recipe_sha256=recipe,reviewed_recipe_pin="0"*64)
if __name__=="__main__":unittest.main(verbosity=2)
