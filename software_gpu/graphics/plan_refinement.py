"""Numerical scheduling thresholds for ARE's existing, byte-equivalent CPU plan."""
from dataclasses import replace
from functools import lru_cache, partial
from pathlib import Path

import numpy as np

from ..learning import bucket, implementation_id, scope_key
from .. import refinement
from .batch_shader import VertexColorShader, _NATIVE_VERTEX_COLOR_METHODS, _VERTEX_COLOR_BATCH
from .surface_plan import DEFAULT_PLAN_POLICY
from .tile_backend import rasterize_tiles


PLAN_LEVELS = {"scan_min_samples": (32, 64, 128, 256, 257),
               "batch_min_samples": (1, 2, 4, 8, 16),
               "draw_min_bbox_samples_per_triangle": (16, 32, 64, 128, 256)}


@lru_cache(maxsize=128)
def plan_for(scan_min_samples=DEFAULT_PLAN_POLICY.scan_min_samples,
             batch_min_samples=DEFAULT_PLAN_POLICY.batch_min_samples,
             draw_min_bbox_samples_per_triangle=DEFAULT_PLAN_POLICY.draw_min_bbox_samples_per_triangle):
    return replace(DEFAULT_PLAN_POLICY, scan_min_samples=scan_min_samples, batch_min_samples=batch_min_samples,
                   draw_min_bbox_samples_per_triangle=draw_min_bbox_samples_per_triangle)


_PURE_SHADER_METHODS = {
    "vertex_shader": _NATIVE_VERTEX_COLOR_METHODS[0],
    "vertex_preparation_equivalent_to": _NATIVE_VERTEX_COLOR_METHODS[0],
    "fragment_shader": _NATIVE_VERTEX_COLOR_METHODS[1],
    "fragment_shader_batch": _VERTEX_COLOR_BATCH,
    "batch_fragment_equivalent_to": _NATIVE_VERTEX_COLOR_METHODS[1],
}


def pure_color(shader):
    return (type(shader) is VertexColorShader
            and not _PURE_SHADER_METHODS.keys() & vars(shader).keys()
            and all(getattr(VertexColorShader, name, None) is method for name, method in _PURE_SHADER_METHODS.items()))


@lru_cache(maxsize=1)
def source_id():
    root = Path(__file__).parent
    return implementation_id(__file__, refinement.__file__, *(root / name for name in
                             ("rasterizer.py", "learned_tiles.py", "surface_plan.py", "tile_backend.py",
                              "framebuffer.py", "shader.py", "geometry.py", "batch_shader.py",
                              "preparation_cache.py")))


def refined_plan_draw(renderer, triangles, shader, bins, bbox, timing):
    from .learned_tiles import fingerprint

    fb = renderer.fb
    levels = dict(PLAN_LEVELS)
    if bins is not None:
        # Cached features are tied to the scan threshold used at setup.
        del levels["scan_min_samples"]
    defaults = {k: getattr(DEFAULT_PLAN_POLICY, k) for k in levels}
    scope = scope_key(stage="surface-plan-refinement", backend=renderer.backend, source=source_id(),
                      numpy=np.__version__, width=fb.width, height=fb.height, tile=renderer.tile_size,
                      workers=renderer.num_threads, triangles=bucket(len(triangles)), bbox=bbox,
                      prepared=bins is not None)

    def publish(target, painted):
        np.copyto(target.color_buffer, painted.color_buffer)
        np.copyto(target.depth_buffer, painted.depth_buffer)

    def paint(target, settings):
        # A refined operation can fail after writing pixels. Publish its private
        # result only on success. Charge these two transfers to its timed path.
        painted = target if settings == defaults else target.copy()
        plan = rasterize_tiles(painted, triangles, shader, renderer.tile_size, renderer.executor,
                               renderer.num_threads, planned=True, prepared_bins=bins,
                               plan_policy=plan_for(**settings))
        if painted is not target:
            publish(target, painted)
        return target, plan

    result, receipt = renderer.coordinate_refiner.run(
        scope, defaults, levels, partial(paint, fb), lambda output: fingerprint(output[0]), timing=timing,
        prepare_probe=lambda: partial(paint, fb.copy()))
    drawn, renderer.last_plan_receipt = result
    if drawn is not fb:
        publish(fb, drawn)
    return receipt
