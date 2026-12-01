"""Provenance tests in actual temporary Git repos, not Android runtime evidence."""

import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from tools import geckoview_build_identity as identity


@unittest.skipUnless(shutil.which("git"), "Git is required for real source-identity verification")
class GeckoViewIdentityTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="are-geckoview-identity-")
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        self.git("init", "--quiet")
        self.git("config", "core.autocrlf", "false")
        self.write(".gitignore", "build/\n__pycache__/\n*.ignored-source\n")
        self.write(f"{identity.PROTOTYPE}/.gitignore", "/build/\n/.gradle/\n/.cxx/\n/local.properties\n")
        self.write("tools/geckoview_build_identity.py", Path(identity.__file__).read_text(encoding="utf-8"))
        for relative in identity.NATIVE_SOURCES:
            # These are explicit source-identity fixtures, not renderer outputs.
            self.write(relative, f"committed source fixture: {relative}\n")
        self.extension = f"{identity.PROTOTYPE}/src/main/assets/extension/manifest.json"
        self.write(self.extension, '{"name":"source identity fixture"}\n')
        self.sha = self.commit("Initial source identity fixture")

    def git(self, *args):
        result = subprocess.run(
            ["git", "-C", str(self.root), *args], capture_output=True, check=True,
        )
        return result.stdout.decode().strip()

    def write(self, relative, contents):
        path = self.root / relative
        path.parent.mkdir(parents=True, exist_ok=True)
        # Canonical fixture bytes must not depend on the host's newline default.
        path.write_bytes(contents.encode("utf-8"))
        return path

    def commit(self, message):
        self.git("add", "--all")
        self.git(
            "-c", "user.name=GeckoView Identity Test", "-c", "user.email=identity-test@example.invalid",
            "-c", "commit.gpgSign=false", "-c", "core.hooksPath=/dev/null",
            "commit", "--quiet", "-m", message,
        )
        return self.git("rev-parse", "HEAD")

    def cli(self, sha, output):
        return subprocess.run(
            [sys.executable, str(self.root / "tools/geckoview_build_identity.py"),
             "--sha", sha, "--output", str(output)],
            cwd=self.root, capture_output=True, text=True, check=False,
        )

    def test_clean_committed_identity_has_exact_schema_and_canonical_hash(self):
        manifest = identity.native_manifest(self.root)
        self.assertEqual(sorted(identity.NATIVE_SOURCES), [entry["path"] for entry in manifest])
        for entry in manifest:
            data = (self.root / entry["path"]).read_bytes()
            self.assertEqual({"path", "bytes", "sha256"}, set(entry))
            self.assertEqual(len(data), entry["bytes"])
            self.assertEqual(hashlib.sha256(data).hexdigest(), entry["sha256"])
        canonical = json.dumps(manifest, sort_keys=True, separators=(",", ":")).encode()
        digest = hashlib.sha256(canonical).hexdigest()
        self.assertEqual(digest, identity.native_fingerprint(self.root))
        self.assertEqual({
            "schema": "are.geckoview-build.v1", "source_sha": self.sha,
            "geckoview_version": identity.GECKOVIEW_VERSION,
            "native_source_sha256": digest, "native_sources": manifest,
        }, identity.build_identity(self.sha, self.root))

    def test_cli_writes_reproducible_asset_after_verification(self):
        output = self.root / identity.PROTOTYPE / "build/generated/areGeckoAssets/are-gecko-build.json"
        first = self.cli(self.sha, output)
        self.assertEqual(0, first.returncode, first.stderr)
        data = output.read_bytes()
        self.assertEqual(identity.build_identity(self.sha, self.root), json.loads(data))
        second = self.cli(self.sha, output)
        self.assertEqual(0, second.returncode, second.stderr)
        self.assertEqual(data, output.read_bytes())

    def test_real_crlf_clone_uses_product_lf_policy_and_preserves_binary_assets(self):
        self.write(".gitattributes", (identity.ROOT / ".gitattributes").read_text(encoding="utf-8"))
        self.write("native/symbolic/extra-source.cpp", "source outside the existing header-only rule\n")
        self.write("outside-policy.txt", "Git must convert this control file\n")
        binary_name = f"{identity.PROTOTYPE}/src/main/assets/fixture.bin"
        binary = b"\x00binary asset\r\nunchanged\n"
        (self.root / binary_name).write_bytes(binary)
        revision = self.commit("Apply the actual product line-ending policy")
        expected = identity.build_identity(revision, self.root)

        with tempfile.TemporaryDirectory(prefix="are-geckoview-crlf-clone-") as temporary:
            clone = Path(temporary) / "checkout"
            subprocess.run(
                ["git", "clone", "--quiet", "--config", "core.autocrlf=true", str(self.root), str(clone)],
                capture_output=True, check=True,
            )
            status = subprocess.check_output(["git", "-C", str(clone), "status", "--porcelain"])
            self.assertEqual(b"", status)
            self.assertEqual(b"Git must convert this control file\r\n", (clone / "outside-policy.txt").read_bytes())
            self.assertEqual(binary, (clone / binary_name).read_bytes())
            sources = self.git("ls-files", "--", *identity.SOURCE_SCOPES).splitlines()
            for relative in sources:
                with self.subTest(relative=relative):
                    self.assertEqual((self.root / relative).read_bytes(), (clone / relative).read_bytes())
            self.assertEqual(expected, identity.build_identity(revision, clone))
            self.assertEqual(identity.native_fingerprint(self.root), identity.native_fingerprint(clone))

            (clone / self.extension).write_bytes(b"real source modification\n")
            with self.assertRaisesRegex(identity.BuildIdentityError, "dirty"):
                identity.build_identity(revision, clone)

    def test_mismatched_and_invalid_revisions_are_rejected(self):
        for sha in ("0" * 40, self.sha[:-1], self.sha.upper(), "refs/heads/main", "g" * 40):
            with self.subTest(sha=sha), self.assertRaises(identity.BuildIdentityError):
                identity.build_identity(sha, self.root)

    def test_dirty_native_source_is_rejected_unstaged_and_staged(self):
        self.write(identity.NATIVE_SOURCES[0], "changed source\n")
        with self.assertRaisesRegex(identity.BuildIdentityError, "dirty"):
            identity.build_identity(self.sha, self.root)
        self.git("add", identity.NATIVE_SOURCES[0])
        with self.assertRaisesRegex(identity.BuildIdentityError, "dirty"):
            identity.build_identity(self.sha, self.root)

    def test_changed_extension_or_other_tracked_file_is_rejected(self):
        for relative in (self.extension, ".gitignore"):
            with self.subTest(relative=relative):
                original = (self.root / relative).read_text(encoding="utf-8")
                self.write(relative, original + "changed\n")
                with self.assertRaisesRegex(identity.BuildIdentityError, "dirty"):
                    identity.build_identity(self.sha, self.root)
                self.write(relative, original)

    def test_new_project_sources_are_rejected_even_when_ignored(self):
        for relative in (
            f"{identity.PROTOTYPE}/src/main/java/NewInput.java",
            f"{identity.PROTOTYPE}/src/main/assets/extension/new.js",
            f"{identity.PROTOTYPE}/src/main/cpp/new.ignored-source",
            "native/raster/new.hpp",
        ):
            with self.subTest(relative=relative):
                path = self.write(relative, "uncommitted source\n")
                with self.assertRaisesRegex(identity.BuildIdentityError, "Untracked source"):
                    identity.build_identity(self.sha, self.root)
                path.unlink()

    def test_new_staged_source_is_not_the_committed_revision(self):
        relative = f"{identity.PROTOTYPE}/src/main/java/NewInput.java"
        self.write(relative, "new source\n")
        self.git("add", relative)
        with self.assertRaisesRegex(identity.BuildIdentityError, "dirty"):
            identity.build_identity(self.sha, self.root)

    def test_generated_outputs_and_local_sdk_path_do_not_change_identity(self):
        before = identity.build_identity(self.sha, self.root)
        for relative in (
            f"{identity.PROTOTYPE}/build/outputs/debug.apk",
            f"{identity.PROTOTYPE}/.gradle/task-history.bin",
            f"{identity.PROTOTYPE}/.cxx/compiled-object.o",
            f"{identity.PROTOTYPE}/local.properties",
        ):
            self.write(relative, "local generated fixture\n")
        self.assertEqual(before, identity.build_identity(self.sha, self.root))

    def test_native_fingerprint_changes_only_with_its_content_manifest(self):
        before = identity.native_fingerprint(self.root)
        self.write(identity.NATIVE_SOURCES[-1], "changed native fixture\n")
        after = identity.native_fingerprint(self.root)
        self.assertNotEqual(before, after)
        revision = self.commit("Commit changed native fixture")
        self.assertNotEqual(self.sha, revision)
        self.assertEqual(after, identity.build_identity(revision, self.root)["native_source_sha256"])
        with self.assertRaises(identity.BuildIdentityError):
            identity.build_identity(self.sha, self.root)

    def test_assume_unchanged_cannot_conceal_modified_source_bytes(self):
        self.git("update-index", "--assume-unchanged", self.extension)
        self.write(self.extension, '{"changed":"hidden from git status"}\n')
        self.assertEqual("", self.git("status", "--porcelain", "--untracked-files=no"))
        with self.assertRaisesRegex(identity.BuildIdentityError, "Source bytes differ"):
            identity.build_identity(self.sha, self.root)

    def test_missing_committed_native_input_is_rejected(self):
        relative = identity.NATIVE_SOURCES[0]
        self.git("rm", relative)
        revision = self.commit("Remove required native fixture")
        with self.assertRaisesRegex(identity.BuildIdentityError, "not committed"):
            identity.build_identity(revision, self.root)
        with self.assertRaisesRegex(identity.BuildIdentityError, "missing"):
            identity.native_manifest(self.root)

    def test_failed_cli_does_not_create_a_provenance_asset(self):
        output = self.root / identity.PROTOTYPE / "build/rejected/are-gecko-build.json"
        self.write(self.extension, "dirty extension source\n")
        result = self.cli(self.sha, output)
        self.assertNotEqual(0, result.returncode)
        self.assertIn("dirty", result.stderr)
        self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
