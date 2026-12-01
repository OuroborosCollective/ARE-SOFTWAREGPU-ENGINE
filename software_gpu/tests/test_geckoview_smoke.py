"""Admission/oracle tests only; fixtures are never Android runtime evidence.

The separate GeckoView workflow installs and executes both bridge commands on
an actual emulator. These unit tests exercise the verifier's failure boundary.
"""
import copy
import hashlib
import json
from pathlib import Path
import struct
import tempfile
import time
import unittest
from zipfile import ZipFile

from tools import geckoview_prototype_smoke as smoke
from tools.release_gate import ReleaseGateError


BUILD = {"schema": "are.geckoview-build.v1", "source_sha": "1" * 40,
         "native_source_sha256": "2" * 64, "geckoview_version": "unit-test-fixture",
         "native_sources": []}
EXPECTED_HASH = "4b0b968560730b1a283a0f00946021da727ec963a7311ca120422424a841e91a"


def render_fixture():
    return {
        "schema": "are.geckoview-render.v1", "request_id": "render-1",
        "scene": "triangle64-v1", "source_sha": BUILD["source_sha"],
        "native_source_sha256": BUILD["native_source_sha256"],
        "geckoview_version": BUILD["geckoview_version"],
        "width": 64, "height": 64, "rgba_bytes": 16384, "red_pixels": 2016,
        "rgba_sha256": EXPECTED_HASH, "browser_rgba_sha256": EXPECTED_HASH,
        "canvas_rgba_sha256": EXPECTED_HASH, "native_abi": "x86_64",
        "native_invocations": 1, "draw_counts": [4096, 2016, 2016],
        "render_on_ui_thread": False, "bridge_acknowledged": True, "native_render_ns": 1000,
    }


def xml_fixture(**changes):
    node = {"package": smoke.PACKAGE, "content-desc": smoke.RENDER_BUTTON,
            "enabled": "true", "clickable": "true", "bounds": "[20,80][220,140]"}
    node.update(changes)
    element = smoke.ET.Element("hierarchy")
    smoke.ET.SubElement(element, "node", node)
    return smoke.ET.tostring(element, encoding="unicode")


def elf_fixture(abi):
    # Minimal synthetic header for admission tests; never a loadable library.
    header = bytearray(20)
    header[:6] = b"\x7fELF\x02\x01"
    struct.pack_into("<HH", header, 16, 3, {"x86_64": 62, "arm64-v8a": 183}[abi])
    return bytes(header)


def zip_fixture(path, abi="x86_64", build=None, extra_library=None):
    # ZIP fixtures are not signed APKs and never enter the emulator path.
    with ZipFile(path, "w") as archive:
        archive.writestr(smoke.BUILD_ASSET, json.dumps(BUILD if build is None else build))
        for library in ("libare_gecko_renderer.so", "libxul.so"):
            archive.writestr(f"lib/{abi}/{library}", elf_fixture(abi))
        if extra_library:
            archive.writestr(extra_library[0], extra_library[1])


class GeckoPixelOracleTests(unittest.TestCase):
    def test_fixed_scene_has_exact_opaque_pixel_bytes_and_known_digest(self):
        rgba = smoke.expected_rgba()
        self.assertEqual(len(rgba), 16384)
        self.assertEqual(smoke.verify_pixels(rgba), EXPECTED_HASH)
        self.assertEqual(sum(rgba[index] == 255 for index in range(0, len(rgba), 4)), 2016)
        self.assertEqual(rgba[:4], b"\xff\x00\x00\xff")
        self.assertEqual(rgba[63 * 4:64 * 4], b"\x00\x00\x00\xff")
        self.assertTrue(all(alpha == 255 for alpha in rgba[3::4]))

    def test_equal_red_count_and_self_consistent_hash_cannot_hide_moved_pixel(self):
        rgba = bytearray(smoke.expected_rgba())
        rgba[0:4], rgba[-4:] = rgba[-4:], rgba[0:4]
        record = render_fixture()
        changed_hash = hashlib.sha256(rgba).hexdigest()
        for field in ("rgba_sha256", "browser_rgba_sha256", "canvas_rgba_sha256"):
            record[field] = changed_hash
        with self.assertRaises(ReleaseGateError):
            smoke.verify_render_receipt(record, bytes(rgba), BUILD, "render-1", 1)

    def test_rejects_wrong_length_clear_color_and_transparent_pixels(self):
        baseline = smoke.expected_rgba()
        wrong_clear = bytearray(baseline)
        wrong_clear[-4] = 1
        transparent = bytearray(baseline)
        transparent[3] = 0
        for rgba in (baseline[:-1], baseline + b"\x00", bytes(wrong_clear), bytes(transparent)):
            with self.subTest(length=len(rgba)), self.assertRaises(ReleaseGateError):
                smoke.verify_pixels(rgba)


class GeckoReceiptAdmissionTests(unittest.TestCase):
    def test_restart_fixture_requires_reset_count_and_separate_exports(self):
        original = render_fixture()
        self.assertEqual(smoke.verify_render_receipt(original, smoke.expected_rgba(),
                                                    BUILD, "render-1", 1), EXPECTED_HASH)
        restarted = dict(original, native_render_ns=2000)
        self.assertEqual(smoke.verify_render_receipt(restarted, smoke.expected_rgba(),
                                                    BUILD, "render-1", 1), EXPECTED_HASH)
        with self.assertRaises(ReleaseGateError):
            smoke.verify_render_receipt(dict(restarted, native_invocations=3), smoke.expected_rgba(),
                                        BUILD, "render-1", 1)
        with tempfile.TemporaryDirectory() as directory:
            original_bytes = json.dumps(original).encode()
            restarted_bytes = json.dumps(restarted).encode()
            smoke.export_readback(directory, "render-1.json", original_bytes)
            smoke.export_readback(directory, "restarted-render-1.json", restarted_bytes)
            with self.assertRaises(FileExistsError):
                smoke.export_readback(directory, "render-1.json", restarted_bytes)
            self.assertEqual((Path(directory) / "render-1.json").read_bytes(), original_bytes)
            self.assertEqual((Path(directory) / "restarted-render-1.json").read_bytes(), restarted_bytes)
            with self.assertRaises(ReleaseGateError):
                smoke.export_readback(directory, "../render-1.json", original_bytes)

    def test_rejects_missing_or_false_causal_identity(self):
        changes = {"source_sha": "3" * 40, "native_source_sha256": "4" * 64,
                   "geckoview_version": "different", "request_id": "render-2",
                   "scene": "other", "native_abi": "arm64-v8a", "native_invocations": 2,
                   "bridge_acknowledged": False, "render_on_ui_thread": True,
                   "draw_counts": [4096, 2016, 0]}
        for field, value in changes.items():
            with self.subTest(field=field):
                record = render_fixture()
                record[field] = value
                with self.assertRaises(ReleaseGateError):
                    smoke.verify_render_receipt(record, smoke.expected_rgba(), BUILD, "render-1", 1)
                del record[field]
                with self.assertRaises(ReleaseGateError):
                    smoke.verify_render_receipt(record, smoke.expected_rgba(), BUILD, "render-1", 1)

    def test_all_three_hashes_must_match_the_independent_bytes(self):
        for field in ("rgba_sha256", "browser_rgba_sha256", "canvas_rgba_sha256"):
            with self.subTest(field=field):
                record = render_fixture()
                record[field] = "0" * 64
                with self.assertRaises(ReleaseGateError):
                    smoke.verify_render_receipt(record, smoke.expected_rgba(), BUILD, "render-1", 1)

    def test_integer_boolean_and_duration_types_are_not_interchangeable(self):
        for field, values in (("native_invocations", [True, "1"]),
                              ("bridge_acknowledged", [1, "true"]),
                              ("native_render_ns", [True, 0, -1, "1000", 60_000_000_000])):
            for value in values:
                with self.subTest(field=field, value=value):
                    record = render_fixture()
                    record[field] = value
                    with self.assertRaises(ReleaseGateError):
                        smoke.verify_render_receipt(record, smoke.expected_rgba(), BUILD, "render-1", 1)

    def test_rejection_must_not_add_a_native_invocation(self):
        rejection = {"schema": "are.geckoview-rejection.v1", "request_id": "reject-3",
                     "source_sha": BUILD["source_sha"], "error": "UNSUPPORTED_SCENE",
                     "bridge_acknowledged": True, "native_invocations": 2}
        smoke.verify_rejection(rejection, BUILD)
        for field, value in (("native_invocations", 3), ("error", "SUCCESS"),
                             ("bridge_acknowledged", False), ("source_sha", "0" * 40)):
            changed = dict(rejection, **{field: value})
            with self.subTest(field=field), self.assertRaises(ReleaseGateError):
                smoke.verify_rejection(changed, BUILD)


class GeckoUiAndArchiveAdmissionTests(unittest.TestCase):
    def test_tap_location_comes_from_observed_enabled_button_bounds(self):
        self.assertEqual(smoke.button_center(xml_fixture(), smoke.RENDER_BUTTON), (120, 110))
        restart = xml_fixture(**{"content-desc": "ARE Restart diagnostic"})
        self.assertEqual(smoke.button_center(restart, smoke.RESTART_BUTTON), (120, 110))
        for changes in ({"package": "another.app"}, {"enabled": "false"}, {"clickable": "false"},
                        {"bounds": "[1,2][1,2]"}, {"bounds": "unavailable"}):
            with self.subTest(changes=changes), self.assertRaises(ReleaseGateError):
                smoke.button_center(xml_fixture(**changes), smoke.RENDER_BUTTON)

        root = smoke.ET.fromstring(xml_fixture())
        root.append(copy.deepcopy(root[0]))
        with self.assertRaises(ReleaseGateError):
            smoke.button_center(smoke.ET.tostring(root, encoding="unicode"), smoke.RENDER_BUTTON)

    def test_status_resource_id_polling_and_deadline_are_strict(self):
        def status_xml(text):
            return xml_fixture(**{"content-desc": "",
                                  "resource-id": "de.arelorian.softwaregpu.gecko:id/bridge_status", "text": text})

        status = status_xml("Bereit")
        self.assertEqual(smoke.bridge_status(status), "Bereit")
        self.assertEqual(smoke.bridge_status(xml_fixture(**{"content-desc": "ARE Bridge status", "text": "Bereit"})), "")
        self.assertEqual(smoke.bridge_status(xml_fixture(**{"package": "another.app",
                                                         "resource-id": smoke.STATUS_RESOURCE_ID, "text": "Bereit"})), "")
        root = smoke.ET.fromstring(status)
        root.append(copy.deepcopy(root[0]))
        self.assertEqual(smoke.bridge_status(smoke.ET.tostring(root, encoding="unicode")), "")

        # Synthetic observations test the waiter only; the workflow supplies real UI snapshots.
        waiting = iter((status_xml("Native Szene wird berechnet …"), status_xml("Native Szene wird berechnet …"),
                        status_xml("Bild geprüft")))
        self.assertEqual(smoke.wait_for_status(lambda: next(waiting), "Bild geprüft", interval_seconds=0),
                         status_xml("Bild geprüft"))
        with self.assertRaises(ReleaseGateError):
            smoke.wait_for_status(lambda: status_xml("Fehler: BRIDGE_DISCONNECTED"), "Bereit")
        with self.assertRaises(ReleaseGateError):
            smoke.wait_for_status(lambda: status_xml("Native Szene wird berechnet …"), "Bild geprüft",
                                  timeout_seconds=0.002, interval_seconds=0)

        def late_observation():
            # A short sleep can finish within one coarse monotonic-clock tick.
            # Observe real clock progress, so this capture actually returns late.
            minimum_elapsed = max(0.020, 4 * time.get_clock_info("monotonic").resolution)
            started = time.monotonic()
            while time.monotonic() - started <= minimum_elapsed:
                time.sleep(0.005)
            return status_xml("Bereit")

        with self.assertRaises(ReleaseGateError):
            smoke.wait_for_status(late_observation, "Bereit", timeout_seconds=0.002)

    def test_each_split_requires_its_own_real_elf_architecture(self):
        for abi in ("x86_64", "arm64-v8a"):
            smoke.verify_elf_header(elf_fixture(abi), abi)
            with tempfile.TemporaryDirectory() as directory:
                path = Path(directory) / "synthetic-inspection-fixture.apk"
                zip_fixture(path, abi)
                metadata = smoke.inspect_apk(path, abi, BUILD)
                self.assertEqual(metadata["abi"], abi)
                other = "arm64-v8a" if abi == "x86_64" else "x86_64"
                with self.assertRaises(ReleaseGateError):
                    smoke.inspect_apk(path, other, BUILD)
                with self.assertRaises(ReleaseGateError):
                    smoke.verify_elf_header(elf_fixture(other), abi)

    def test_archive_checks_source_identity_and_every_native_library(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "synthetic-inspection-fixture.apk"
            changed_build = dict(BUILD, source_sha="0" * 40)
            zip_fixture(path, build=changed_build)
            with self.assertRaises(ReleaseGateError):
                smoke.inspect_apk(path, "x86_64", BUILD)
            for extra in (("lib/arm64-v8a/libother.so", elf_fixture("arm64-v8a")),
                          ("lib/x86_64/libother.so", elf_fixture("arm64-v8a"))):
                zip_fixture(path, extra_library=extra)
                with self.subTest(name=extra[0]), self.assertRaises(ReleaseGateError):
                    smoke.inspect_apk(path, "x86_64", BUILD)

    def test_missing_jni_library_and_oversized_build_metadata_fail(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "synthetic-inspection-fixture.apk"
            with ZipFile(path, "w") as archive:
                archive.writestr(smoke.BUILD_ASSET, json.dumps(BUILD))
                archive.writestr("lib/x86_64/libxul.so", elf_fixture("x86_64"))
            with self.assertRaises(ReleaseGateError):
                smoke.inspect_apk(path, "x86_64", BUILD)
            zip_fixture(path, build=dict(BUILD, excessive="x" * smoke.MAX_JSON_BYTES))
            with self.assertRaises(ReleaseGateError):
                smoke.inspect_apk(path, "x86_64", BUILD)

    def test_pss_is_an_observed_nonzero_sample(self):
        self.assertEqual(smoke.parse_total_pss(" TOTAL PSS: 20480 TOTAL RSS: 40000"), 20480)
        for text in ("TOTAL PSS: 0", "TOTAL RSS: 40000", "TOTAL PSS: unavailable"):
            with self.subTest(text=text), self.assertRaises(ReleaseGateError):
                smoke.parse_total_pss(text)


if __name__ == "__main__":
    unittest.main()
