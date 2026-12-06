"""Regression tests for Issue #365: randomized intra-process policy A/B & ablations."""
import copy
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest

from software_gpu.research.bio_workrooms import POLICIES
from software_gpu.research.model_probe import (
    build_model_probe,
    decode_ab_output,
    load_asset,
    run_model_ab,
    splitmix64_order,
    write_scene,
)
from software_gpu.tests.fixtures.model_fixture import make_glb
from tools.benchmark_policy_ab import (
    PROTOCOL,
    evaluate_winner,
    summarize_paired,
    summarize_series,
    verify_report,
)

REPO_ROOT = Path(__file__).resolve().parents[2]


class TestPolicyABBenchmark(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory(prefix="are-policy-ab-")
        cls.root = Path(cls.temp.name)
        cls.exe, cls.build = build_model_probe(cls.root / "native")

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def _pbr_asset(self, name="fixture.glb", repeated_faces=4):
        path = self.root / name
        entry = make_glb(path, surface=True, repeated_faces=repeated_faces)
        return entry, load_asset(path, entry, profile="pbr")

    def test_splitmix64_order_deterministic_and_seed_sensitive(self):
        policies = ("locality", "locality+reuse", "locality+frontier", "combined")
        first = splitmix64_order(365, policies, 15)
        second = splitmix64_order(365, policies, 15)
        other = splitmix64_order(999, policies, 15)
        self.assertEqual(first, second)
        self.assertEqual(len(first), 15)
        self.assertTrue(all(set(r) == set(policies) and len(r) == len(policies) for r in first))
        self.assertNotEqual(first, other)
        for bad_seed in (-1, True, "365"):
            with self.assertRaisesRegex(ValueError, "MODEL_SEED"):
                splitmix64_order(bad_seed, policies, 15)
        for bad_pols in (["locality"], ["locality", "locality"]):
            with self.assertRaisesRegex(ValueError, "MODEL_COMPARE_POLICIES"):
                splitmix64_order(365, bad_pols, 15)

    def test_native_intra_process_ab_and_progression_hash_parity(self):
        _, asset = self._pbr_asset("ab_pbr.glb")
        camera = dict(eye=[0, 0, 4], target=[0, 0, 0], up=[0, 1, 0], fov_y_degrees=43, near=0.1, far=80)
        request = self.root / "ab_request.bin"
        write_scene(
            request,
            [dict(asset=asset, clip=0)],
            [0.0, 0.5, 1.0, 1.5],
            pixels=64,
            tile=16,
            projection="perspective",
            camera=camera,
            render_profile="pbr",
        )
        for policies in (
            ("combined", "locality"),
            ("locality", "locality+reuse", "locality+frontier", "combined"),
        ):
            with self.subTest(policies=policies):
                out = run_model_ab(
                    self.exe,
                    request,
                    policies,
                    workers=4,
                    repeats=15,
                    seed=365,
                    render_profile="pbr",
                    lighting_profile="studio-v1",
                )
                rec = out["receipt"]
                self.assertEqual(rec["protocol"], "are.model-probe.ab-receipt.v1")
                self.assertTrue(rec["intra_process"])
                self.assertTrue(rec["full_buffer_parity"])
                self.assertTrue(rec["serial_reference_warmup"])
                self.assertEqual(rec["warmups"], 3)
                self.assertEqual(rec["repeats"], 15)
                self.assertEqual(rec["seed"], 365)
                self.assertEqual(rec["round_orders"], splitmix64_order(365, policies, 15))
                self.assertEqual(out["frames"].shape, (15, 64, 64, 4))
                self.assertEqual(
                    rec["final_resolved_sha256"],
                    hashlib.sha256(out["resolved"].tobytes()).hexdigest(),
                )
                self.assertEqual(
                    rec["final_depth_sha256"],
                    hashlib.sha256(out["depth"].tobytes()).hexdigest(),
                )
                # Ensure distinct phases actually appear in non-identical permutations
                if len(policies) == 2:
                    orders_seen = {tuple(r) for r in rec["round_orders"]}
                    self.assertEqual(orders_seen, {("combined", "locality"), ("locality", "combined")})

    def test_native_compare_rejects_bad_seed_and_policies(self):
        _, asset = self._pbr_asset("neg_pbr.glb")
        camera = dict(eye=[0, 0, 4], target=[0, 0, 0], up=[0, 1, 0], fov_y_degrees=43, near=0.1, far=80)
        request = self.root / "neg_request.bin"
        write_scene(
            request, [dict(asset=asset, clip=0)], [0.0], 64, 16,
            projection="perspective", camera=camera, render_profile="pbr",
        )
        for bad_pols, bad_seed in (
            ("combined", "365"),
            ("combined,combined", "365"),
            ("combined,invented", "365"),
            ("combined,locality", "-1"),
            ("combined,locality", "abc"),
        ):
            proc = subprocess.run(
                [str(self.exe), str(request), "2", "1", bad_pols, "compare", "legacy", bad_seed],
                capture_output=True,
                timeout=30,
            )
            self.assertEqual(proc.returncode, 2)
            self.assertEqual(proc.stdout, b"")

    def test_decode_ab_output_rejects_tampered_order_hashes_or_parity(self):
        _, asset = self._pbr_asset("tamper_pbr.glb")
        camera = dict(eye=[0, 0, 4], target=[0, 0, 0], up=[0, 1, 0], fov_y_degrees=43, near=0.1, far=80)
        request = self.root / "tamper_request.bin"
        write_scene(
            request, [dict(asset=asset, clip=0)], [0.0, 1.0], 64, 16,
            projection="perspective", camera=camera, render_profile="pbr",
        )
        raw = subprocess.run(
            [str(self.exe), str(request), "2", "2", "combined,locality", "compare", "legacy", "42"],
            capture_output=True, check=True, timeout=30,
        ).stdout
        decode_ab_output(raw, ["combined", "locality"], workers=2, repeats=2, seed=42, render_profile="pbr")
        for bad in (b"", raw[:-1], raw + b"x", b"BADMAGIC" + raw[8:]):
            with self.assertRaises(ValueError):
                decode_ab_output(bad, ["combined", "locality"], workers=2, repeats=2, seed=42, render_profile="pbr")
        w, h, n, nj = struct.unpack_from("<4I", raw, 8)
        good = json.loads(raw[24:24 + nj])

        def mutate_and_expect(mutator, regex):
            mut = copy.deepcopy(good)
            mutator(mut)
            enc = json.dumps(mut).encode()
            blob = raw[:8] + struct.pack("<4I", w, h, n, len(enc)) + enc + raw[24 + nj:]
            with self.assertRaisesRegex(ValueError, regex):
                decode_ab_output(blob, ["combined", "locality"], workers=2, repeats=2, seed=42, render_profile="pbr")

        mutate_and_expect(
            lambda d: d.update(round_orders=[list(reversed(d["round_orders"][0]))] + d["round_orders"][1:]),
            "MODEL_AB_ORDER_MISMATCH",
        )
        mutate_and_expect(lambda d: d.update(intra_process=False), "MODEL_AB_OUTPUT_RECEIPT")
        mutate_and_expect(lambda d: d.update(full_buffer_parity=False), "MODEL_AB_OUTPUT_RECEIPT")
        mutate_and_expect(
            lambda d: d["variants"]["locality"]["frame_hashes"][0].update(rgba_sha256="0" * 64),
            "MODEL_AB_CROSS_POLICY_HASH_MISMATCH",
        )

    def test_cli_full_suite_single_command_and_verify_readback(self):
        assets_dir = self.root / "cli_assets"
        assets_dir.mkdir(exist_ok=True)
        files = []
        for idx, alias in enumerate(("mage", "assassin", "axe", "sword")):
            fname = f"{alias}_fixture.glb"
            entry = make_glb(assets_dir / fname, surface=True, repeated_faces=idx + 1)
            entry["alias"] = alias
            entry["file"] = fname
            files.append(entry)
        manifest_path = self.root / "fixture-manifest.json"
        manifest_path.write_text(json.dumps({"protocol": "are.test-fixture-manifest.v1", "files": files}), encoding="utf-8")
        out_dir = self.root / "cli_out"

        proc = subprocess.run(
            [
                sys.executable, str(REPO_ROOT / "tools" / "benchmark_policy_ab.py"),
                "--assets", str(assets_dir),
                "--manifest", str(manifest_path),
                "--output-dir", str(out_dir),
                "--suite", "full",
                "--cases", "animated4",
                "--pixels", "64",
                "--tile", "16",
                "--workers", "4",
                "--repeats", "15",
                "--seed", "365",
                "--projection", "perspective",
                "--render-profile", "pbr",
                "--workload-kind", "synthetic-test-fixture",
            ],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=180,
        )
        self.assertEqual(proc.returncode, 0, proc.stdout + "\n" + proc.stderr)
        self.assertIn("POLICY_AB_PASS", proc.stdout)

        receipt_path = out_dir / "policy-ab-receipt.json"
        self.assertTrue(receipt_path.is_file())
        report = json.loads(receipt_path.read_text(encoding="utf-8"))
        self.assertEqual(report["protocol"], PROTOCOL)
        self.assertEqual(report["config"]["workload_kind"], "synthetic-test-fixture")
        self.assertEqual(report["config"]["repeats"], 15)
        self.assertEqual(report["config"]["warmups"], 3)
        self.assertEqual(len(report["groups"]), 3)
        self.assertEqual([g["group"] for g in report["groups"]], [
            "ab_combined_vs_locality",
            "progression",
            "factor_toggles",
        ])

        # Progression group contains locality, locality+reuse, locality+frontier, combined
        self.assertEqual(
            report["groups"][1]["policies"],
            ["locality", "locality+reuse", "locality+frontier", "combined"],
        )
        # Factor toggles group covers all 12 policies and all 4 factor contrasts (on vs off)
        self.assertEqual(set(report["groups"][2]["policies"]), set(POLICIES))
        factors = {ab["factor"] for ab in report["factor_ablations"]}
        self.assertTrue({"binning", "reuse", "frontier", "checkpoints"}.issubset(factors))

        # Separation of raw, paired, and unpaired historical sections
        self.assertFalse(report["historical_unpaired_reference"]["causally_isolated"])
        self.assertIn("combined", report["raw_measurements"])
        self.assertIn("locality", report["raw_measurements"])
        loc_stats = report["raw_measurements"]["locality"]["total_ms"]
        self.assertEqual(len(loc_stats["raw_samples_ms"]), 15)
        for key in ("median", "p95", "max", "iqr", "mad", "median_ci95"):
            self.assertIn(key, loc_stats)
        self.assertIn("delta_ci95_ms", report["paired_effects"][0]["total_ms"])

        # Asset, source, binary, and pipeline hashes are all bound
        self.assertEqual(len(report["hashes"]["assets"]), 4)
        self.assertEqual(len(report["hashes"]["input_sha256"]), 64)
        self.assertEqual(len(report["hashes"]["binary_sha256"]), 64)
        self.assertEqual(len(report["groups"][0]["pipeline_sha256"]), 64)
        self.assertEqual(report["source_sha256_before"], report["source_sha256_after"])

        # CLI --verify readback succeeds
        verify_proc = subprocess.run(
            [sys.executable, str(REPO_ROOT / "tools" / "benchmark_policy_ab.py"), "--verify", str(receipt_path)],
            cwd=str(REPO_ROOT),
            capture_output=True,
            text=True,
            timeout=30,
        )
        self.assertEqual(verify_proc.returncode, 0, verify_proc.stderr)
        self.assertIn("POLICY_AB_RECEIPT_OK", verify_proc.stdout)

        # Verify tamper rejection on saved receipt (both digest and recomputed-digest invariant checks)
        from tools.benchmark_policy_ab import canonical_json, digest_bytes

        bad_digest = copy.deepcopy(report)
        bad_digest["report_sha256"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "POLICY_AB_REPORT_DIGEST"):
            verify_report(bad_digest)

        def resign_and_expect(mutator, regex):
            mut = copy.deepcopy(report)
            mutator(mut)
            payload = {k: v for k, v in mut.items() if k != "report_sha256"}
            mut["report_sha256"] = digest_bytes(canonical_json(payload))
            with self.assertRaisesRegex(ValueError, regex):
                verify_report(mut)

        resign_and_expect(
            lambda r: r["groups"][0].update(pipeline_sha256="0" * 64),
            "POLICY_AB_PIPELINE_HASH_MISMATCH",
        )
        resign_and_expect(
            lambda r: r["groups"][0].update(
                round_orders=[list(reversed(r["groups"][0]["round_orders"][0]))]
                + r["groups"][0]["round_orders"][1:]
            ),
            "POLICY_AB_ORDER_MISMATCH",
        )
        resign_and_expect(
            lambda r: r["groups"][0]["raw_measurements"]["locality"]["total_ms"].update(median=0.001),
            "POLICY_AB_STATS_MISMATCH",
        )
        resign_and_expect(
            lambda r: r["groups"][0]["winner"].update(winner="locality"),
            "POLICY_AB_WINNER_MISMATCH",
        ) if report["groups"][0]["winner"]["winner"] != "locality" else resign_and_expect(
            lambda r: r["groups"][0]["winner"].update(winner="combined"),
            "POLICY_AB_WINNER_MISMATCH",
        )
        resign_and_expect(
            lambda r: r["historical_unpaired_reference"].update(causally_isolated=True),
            "POLICY_AB_HISTORICAL_SEPARATION",
        )
        resign_and_expect(
            lambda r: r["config"].update(repeats=14),
            "POLICY_AB_REPEATS_BELOW_MINIMUM",
        )

    def test_winner_disqualification_on_buffer_or_hash_parity_failure(self):
        # Faster candidate with failed buffer parity MUST be disqualified
        base = {
            "combined": {
                "full_buffer_parity": True,
                "hash_parity": True,
                "total_ms": summarize_series([100.0] * 15),
            },
            "locality": {
                "full_buffer_parity": False,
                "hash_parity": True,
                "total_ms": summarize_series([10.0] * 15),
            },
        }
        res = evaluate_winner(base)
        self.assertEqual(res["winner"], "combined")
        self.assertFalse(res["eligibility"]["locality"]["eligible"])
        self.assertIn("full_buffer_parity_failed", res["eligibility"]["locality"]["disqualification_reasons"])

        # Faster candidate with failed hash parity MUST be disqualified
        base2 = copy.deepcopy(base)
        base2["locality"]["full_buffer_parity"] = True
        base2["locality"]["hash_parity"] = False
        res2 = evaluate_winner(base2)
        self.assertEqual(res2["winner"], "combined")
        self.assertFalse(res2["eligibility"]["locality"]["eligible"])
        self.assertIn("hash_parity_failed", res2["eligibility"]["locality"]["disqualification_reasons"])

        # If all fail parity, no winner may be declared
        base3 = copy.deepcopy(base2)
        base3["combined"]["full_buffer_parity"] = False
        res3 = evaluate_winner(base3)
        self.assertIsNone(res3["winner"])

    def test_paired_stats_and_receipt_tamper_rejection(self):
        s = summarize_paired([10.0] * 15, [8.0] * 15, seed=123)
        self.assertAlmostEqual(s["median_delta_ms"], -2.0)
        self.assertAlmostEqual(s["median_ratio"], 1.25)
        self.assertEqual(s["candidate_faster_pairs"], 15)
        with self.assertRaises(ValueError):
            summarize_series([])
        with self.assertRaises(ValueError):
            summarize_paired([1.0], [1.0, 2.0], seed=1)

        # Build a minimal valid report from real CLI or existing receipt check
        # Verify negative controls on verify_report
        with self.assertRaisesRegex(ValueError, "POLICY_AB_PROTOCOL"):
            verify_report({})


if __name__ == "__main__":
    unittest.main()
