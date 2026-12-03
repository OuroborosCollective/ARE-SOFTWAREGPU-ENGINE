"""Dependency-free references for the Issue 323 WSI verifier.

``exact_reference_frame`` is an independent exact-rational (``fractions``)
rasterization of the single documented native-core case. It shares no code
with the C++ raster. It is the executable provenance of the pinned RGBA
digest (byte-exact) and of the coverage. Depth is compared numerically: the
exact depth of every covered sample is 1/2, while the native raster
interpolates in binary floating point and may land one Float32 ULP below it.
The native depth digest is therefore only a regression pin of that raster,
not an independently derived value.

``validation_layer_activation`` proves from Khronos loader debug output that
the validation layer was inserted into the instance AND device call chains.
Layer discovery text alone (manifest search, ``VK_INSTANCE_LAYERS`` echo) is
deliberately not accepted as activation.
"""
from fractions import Fraction
import hashlib
import re
import struct

WIDTH = HEIGHT = 16
TRIANGLE = ((Fraction(2), Fraction(2)), (Fraction(2), Fraction(14)), (Fraction(14), Fraction(2)))
DEPTH = Fraction(1, 2)
RED = (255, 0, 0, 255)
# SHA-256 of the 16x16 RGBA8 frame; reproduced byte-exactly by
# exact_reference_frame() (see test_vulkan_wsi_reference).
REFERENCE_RGBA_SHA256 = "fd469f0e6f4f038d9ef08fd6674600fd52e9464f244faea72b25a86bccad10f7"
# Regression pin of the NATIVE raster's little-endian Float32 depth frame. Not
# independently derived: it includes the raster's own floating-point rounding.
NATIVE_DEPTH_REGRESSION_SHA256 = "441eba936de32c5ed13b8dab0a6cd0043cec2b6ed525a1b987f79e74680215d0"
# One Float32 ULP just below 1/2 (2**-25): the admitted interpolation error.
DEPTH_TOLERANCE = 2.0 ** -25
VALIDATION_LAYER = "VK_LAYER_KHRONOS_validation"


def _edge(a, b, p):
    return (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])


def _top_left(a, b):
    """Top-left fill rule for an interior on the positive side, y pointing down."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    return dy > 0 or (dy == 0 and dx < 0)


def exact_reference_frame():
    """Return (rgba_bytes, depth_bytes, covered_samples) with exact arithmetic."""
    a, b, c = TRIANGLE
    area = _edge(a, b, c)
    if area == 0:
        raise ValueError("ARE_WSI_REFERENCE_DEGENERATE")
    if area < 0:  # orient so the interior is on the positive side of each edge
        b, c = c, b
    edges = ((a, b), (b, c), (c, a))
    rgba, depth, covered = bytearray(WIDTH * HEIGHT * 4), [], 0
    for y in range(HEIGHT):
        for x in range(WIDTH):
            sample = (Fraction(2 * x + 1, 2), Fraction(2 * y + 1, 2))
            inside = True
            for start, end in edges:
                value = _edge(start, end, sample)
                if value < 0 or (value == 0 and not _top_left(start, end)):
                    inside = False
                    break
            if inside:
                covered += 1
                rgba[(y * WIDTH + x) * 4:(y * WIDTH + x) * 4 + 4] = bytes(RED)
            depth.append(float(DEPTH) if inside else 1.0)
    return bytes(rgba), struct.pack("<%df" % len(depth), *depth), covered


def compare_native_frame(native_rgba, native_depth):
    """Check a native core frame against the exact reference; return a report.

    RGBA must match byte for byte. Uncovered depth must be exactly 1.0 and
    covered depth within DEPTH_TOLERANCE of the exact value 1/2.
    """
    rgba, depth, covered = exact_reference_frame()
    if bytes(native_rgba) != rgba:
        raise RuntimeError("ARE_WSI_REFERENCE_RGBA_MISMATCH")
    if len(native_depth) != len(depth):
        raise RuntimeError("ARE_WSI_REFERENCE_DEPTH_SIZE")
    cells = WIDTH * HEIGHT
    exact = struct.unpack("<%df" % cells, depth)
    actual = struct.unpack("<%df" % cells, bytes(native_depth))
    worst, inexact = 0.0, 0
    for want, got in zip(exact, actual):
        error = abs(got - want)
        if want == 1.0 and error != 0.0:
            raise RuntimeError("ARE_WSI_REFERENCE_DEPTH_CLEAR_MISMATCH")
        if not error <= DEPTH_TOLERANCE:  # also rejects NaN
            raise RuntimeError("ARE_WSI_REFERENCE_DEPTH_MISMATCH")
        worst = max(worst, error)
        inexact += error != 0.0
    return {"reference": "exact rational raster (software_gpu.drivers.wsi_reference)",
            "covered_samples": covered,
            "rgba_sha256": hashlib.sha256(rgba).hexdigest(),
            "rgba_byte_exact": True,
            "depth_exact_value": "1/2",
            "depth_tolerance": DEPTH_TOLERANCE,
            "depth_max_abs_error": worst,
            "depth_samples_not_bit_exact": inexact}


def validation_layer_activation(log):
    """Activation proof from loader debug text; raises RuntimeError otherwise."""
    text = log.decode("utf-8", "replace") if isinstance(log, (bytes, bytearray)) else log
    name = re.escape(VALIDATION_LAYER)
    proof = {
        "instance_layer_inserted": bool(re.search(
            r'Insert instance layer "?' + name + r'"? \(', text)),
        "device_layer_inserted": bool(re.search(
            r'Inserted device layer "?' + name + r'"? \(', text)),
    }
    for key, title, end in (("instance_callstack", "vkCreateInstance", "<Drivers>"),
                            ("device_callstack", "vkCreateDevice", "<Device>")):
        # The layer must sit between <Loader> and the driver end of the built chain.
        chain = re.search(title + r" layer callstack setup to:(.*?)" + end, text, re.S)
        proof[key] = bool(chain and re.search(
            r"<Loader>.*?^[^\n]*\b" + name + r"\s*$", chain.group(1), re.S | re.M))
    missing = sorted(key for key, present in proof.items() if not present)
    if missing:
        raise RuntimeError("ARE_WSI_VALIDATION_LAYER_NOT_ACTIVE:" + ",".join(missing))
    return proof
