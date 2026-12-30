import copy, hashlib, io, json, math, os, subprocess, sys, tempfile, unittest
from unittest.mock import patch
from pathlib import Path
import worldforge_snapshot_analysis as a

BASE={"schema":"worldforge.unity-mesh.v1","asset":"Cube.fbx","assetPath":"Assets/Samples/Cube.fbx",
"assetGuid":"0123456789abcdef0123456789abcdef",
"vertices":[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
"triangles":[[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]]}

class Contract(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.path=Path(self.temp.name)
        self.mesh=self.path/"mesh.json"
    def tearDown(self):
        self.temp.cleanup()
    def load(self, doc=BASE):
        raw=json.dumps(doc).encode()
        self.mesh.write_bytes(raw)
        x,d=a.load_snapshot(self.mesh)
        self.assertEqual(d,hashlib.sha256(raw).hexdigest())
        return x,d
    def test_real_engine_and_deterministic_tiles(self):
        x,d=self.load()
        y=a.analyze(x,d,16)
        self.assertEqual(y,a.analyze(x,d,16))
        self.assertEqual(y["engineVersion"],"1.2.89")
        self.assertEqual(y["triangleCount"],12)
        self.assertGreater(y["tileCount"],1)
        self.assertEqual(y["bounds"],{"min":[-1,-1,-1],"max":[1,1,1]})
        self.assertTrue(y["analyticalOnly"])
        self.assertEqual(y["sourceSha256"],d)
        a.publish_fresh(self.path/"result.json",y)
        self.assertEqual(json.loads((self.path/"result.json").read_bytes()),y)
    def test_single_cell_duplicate_faces(self):
        x=copy.deepcopy(BASE);x["triangles"].append(x["triangles"][0])
        doc,d=self.load(x); r=a.analyze(doc,d,1)
        self.assertEqual(r["triangleCount"],13)
        self.assertEqual(r["tileCount"],1)
    def test_no_overwrite_and_symlink(self):
        f=self.path/"result"; f.write_text("unchanged")
        with self.assertRaises(FileExistsError): a.publish_fresh(f,{"x":1})
        self.assertEqual(f.read_text(),"unchanged")
        link=self.path/"link";link.symlink_to(self.path/"missing")
        with self.assertRaises(FileExistsError): a.publish_fresh(link,{"x":1})
        self.assertFalse((self.path/"missing").exists())
    def test_reject_invalid_geometry_identity(self):
        variants=[("assetPath","Assets/../Cube.fbx"),("assetGuid","bad"),("asset","Other.fbx"),
                  ("vertices",[[0,0,0],[1,0,0],[0,True,0]]),
                  ("triangles",[[0,1,99]]),("triangles",[[0,True,2]]),("triangles",[]),
                  ("vertices",[[0,0,0]]*25001),("vertices",[[0,0,0],[1,0,0],[0,float("nan"),0]])]
        for k,v in variants:
            with self.subTest(k=k):
                x=copy.deepcopy(BASE);x[k]=v
                self.mesh.write_text(json.dumps(x))
                with self.assertRaises(ValueError): a.load_snapshot(self.mesh)
    def test_duplicate_json_and_symlink_input(self):
        self.mesh.write_text('{"schema":"x","schema":"y"}')
        with self.assertRaises(ValueError):a.load_snapshot(self.mesh)
        link=self.path/"meshlink";link.symlink_to(self.mesh)
        with self.assertRaises(ValueError):a.load_snapshot(link)
    def _assert_swap_refused(self, replacement):
        actual_io, actual_os = io.open, os.open
        swapped = False
        def interleave(path):
            nonlocal swapped
            if not swapped and not isinstance(path, int) and os.fspath(path) == str(self.mesh):
                os.replace(replacement, self.mesh)
                swapped = True
        def io_open(path, *args, **kwargs):
            interleave(path)
            return actual_io(path, *args, **kwargs)
        def os_open(path, *args, **kwargs):
            interleave(path)
            return actual_os(path, *args, **kwargs)
        # Deterministic interleaving at the open boundary. Actual files,
        # replacement, OS descriptors and reads; no simulated file contents.
        with patch.object(io, "open", io_open), patch.object(os, "open", os_open):
            with self.assertRaises((ValueError, OSError)):
                a.load_snapshot(self.mesh)
        self.assertTrue(swapped)

    def test_file_replaced_after_path_check_is_refused(self):
        self.load()
        other = self.path / "other.json"
        doc = copy.deepcopy(BASE)
        doc["assetGuid"] = "f" * 32
        other.write_text(json.dumps(doc))
        self._assert_swap_refused(other)

    def test_symlink_replaced_after_path_check_is_refused(self):
        self.load()
        other = self.path / "other.json"
        other.write_text(json.dumps(BASE))
        link = self.path / "new-link"
        try:
            link.symlink_to(other)
        except OSError as error:
            self.skipTest(str(error))
        self._assert_swap_refused(link)

    def test_stable_regular_snapshot_keeps_exact_source_digest(self):
        doc, _ = self.load()
        self.assertEqual(doc, BASE)

    def test_zero_extent_fails(self):
        x=copy.deepcopy(BASE);x["vertices"]=[[0,0,0]]*8
        doc,d=self.load(x)
        with self.assertRaises(ValueError):a.analyze(doc,d,16)
    def test_all_grid_bounds(self):
        x,d=self.load()
        for cells in (0,65,True):
            with self.assertRaises(ValueError):a.analyze(x,d,cells)

    def test_layered_ring_positive(self):
        x=copy.deepcopy(BASE)
        n=32
        x["vertices"]=[[3*math.cos(2*math.pi*i/n),2*math.sin(2*math.pi*i/n),z]
                       for z in (-0.3,0.0,0.3) for i in range(n)]
        x["triangles"]=[]
        for layer in (0,1):
            for i in range(n):
                j=(i+1)%n; base=layer*n
                x["triangles"].extend([[base+i,base+j,base+n+i],
                                      [base+j,base+n+j,base+n+i]])
        doc,d=self.load(x); r=a.analyze(doc,d,1)
        self.assertTrue(r["ringDetected"])
        self.assertTrue(r["mirrorSymmetric"])
        self.assertEqual(r["layerRingFlags"],[True,True,True])
        self.assertEqual(r["triangleCount"],128)
        self.assertTrue(r["tiles"][0]["ringFastPath"])
    def test_cli_fresh_result_and_failure(self):
        self.load()
        script=str(Path(a.__file__).resolve())
        target=self.path/"cli-result.json"
        args=[sys.executable,"-B",script,"--mesh",str(self.mesh),"--output",str(target),"--cells","4"]
        run=subprocess.run(args,capture_output=True,timeout=60)
        self.assertEqual(run.returncode,0,run.stderr.decode())
        original=target.read_bytes()
        report = json.loads(original)
        self.assertEqual(report["triangleCount"],12)
        # Exact CLI output must carry both analytical-only discriminators so
        # the legacy sidecar consumer cannot mistake it for a prefab request.
        self.assertIs(report["analyticalOnly"], True)
        self.assertEqual(report["sourceSha256"], hashlib.sha256(self.mesh.read_bytes()).hexdigest())
        self.assertEqual(report["schema"], "worldforge.fbx-analysis.v1")
        self.assertNotEqual(subprocess.run(args,capture_output=True,timeout=60).returncode,0)
        self.assertEqual(target.read_bytes(),original)
        self.mesh.write_text('{"invalid":true}')
        missing=self.path/"invalid-result.json"
        run=subprocess.run([sys.executable,"-B",script,"--mesh",str(self.mesh),"--output",str(missing)],
                           capture_output=True,timeout=60)
        self.assertEqual(run.returncode,2)
        self.assertFalse(missing.exists())

if __name__=="__main__":unittest.main(verbosity=2)
