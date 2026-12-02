"""Byte-exact color and depth checks on successive real CPU render requests."""
import unittest

import numpy as np

from software_gpu.benchmarks.compare_layered_frames import quad
from software_gpu.graphics.batch_shader import VertexColorShader
from software_gpu.graphics.framebuffer import Framebuffer
from software_gpu.graphics.rasterizer import SoftwareRasterizer
from software_gpu.research.layered_frame import LayeredFrameRenderer, OpaqueParticle


class CountingShader(VertexColorShader):
    def __init__(self):
        self.calls = 0

    def fragment_shader(self, varyings):
        self.calls += 1
        return self.calls % 256, 91, 73, 255


class LayeredFrameTests(unittest.TestCase):
    def setUp(self):
        self.layers = LayeredFrameRenderer(49, 37, tile_size=8)
        self.addCleanup(self.layers.close)
        self.ref = SoftwareRasterizer(Framebuffer(49, 37), tile_size=8, backend="tiles", num_threads=1)
        self.addCleanup(self.ref.executor.shutdown)

    def verify(self, draws, color=(20, 25, 35, 255), depth=1.0, reference=None):
        frame, counters = self.layers.render(draws, color, depth)
        self.ref.fb.clear(*color, depth=depth)
        for draw in draws if reference is None else reference:
            self.ref.draw_mesh(*draw)
        self.assertEqual(frame.depth_buffer.tobytes(), self.ref.fb.depth_buffer.tobytes())
        self.assertEqual(frame.color_buffer.tobytes(), self.ref.fb.color_buffer.tobytes())
        return frame, counters

    def test_exact_repeat_caller_mutation_and_clear(self):
        draw = quad(0, 0, .8, .2, .75)
        first, _ = self.verify([draw])
        first.color_buffer.fill(0)
        first.depth_buffer.fill(0)
        _, repeat = self.verify([draw])
        self.assertEqual((repeat["route"], repeat["rasterized_tiles"]), ("frame", 0))
        _, changed_clear = self.verify([draw], (3, 5, 7, 9), depth=.43)
        self.assertEqual(changed_clear["reused_tiles"], 0)

    def test_clipping_movement_in_place_color_and_removal(self):
        background = quad(.08, .05, .95, .6, .2)
        small = quad(-.95, .4, .11, -.2, .8)
        self.verify([background, small])
        for v in small[0]:
            v.position[0] += .9
            v.color[1] = .94
        _, moved = self.verify([background, small])
        self.assertGreater(moved["rasterized_tiles"], 0)
        self.assertGreater(moved["reused_tiles"], 0)
        self.verify([background])
        self.verify([])

    def test_tied_depth_draw_order_and_mesh_indices(self):
        a, b = quad(0, 0, .7, .1, .2), quad(0, 0, .7, .1, .9)
        first, _ = self.verify([a, b])
        second, _ = self.verify([b, a])
        self.assertFalse(np.array_equal(first.color_buffer, second.color_buffer))
        self.assertEqual(first.depth_buffer.tobytes(), second.depth_buffer.tobytes())
        b[1].pop()
        self.verify([b, a])

    def test_stateful_draw_executes_on_every_request(self):
        mesh, faces, _ = quad(0, 0, .7, .25, .6)
        actual, expected = CountingShader(), CountingShader()
        for _ in range(2):
            start = actual.calls
            _, counts = self.verify([(mesh, faces, actual)], reference=[(mesh, faces, expected)])
            self.assertEqual(counts["route"], "ordinary")
            self.assertGreater(actual.calls, start)
            self.assertEqual(actual.calls, expected.calls)

    def test_unseen_particles_clipping_depth_ties_and_caller_order(self):
        background = quad(.1, -.2, .5, .15, .6)
        for offset in (0, 1):
            specs = ((0, 0, 5, .2), (25, 18, 12, .98), (25, 18, 12, .2),
                     (25, 18, 8, .2), (48, 36, 0, .1), (100, 70, 32, .1))
            particles = [OpaqueParticle(x+offset, y, r, (21+i, 12+offset, 55, 255), z)
                         for i, (x, y, r, z) in enumerate(specs)]
            actual, receipt = self.layers.render([background], particles=particles)
            self.ref.fb.clear()
            self.ref.draw_mesh(*background)
            for p in particles:
                for y in range(self.ref.fb.height):
                    for x in range(self.ref.fb.width):
                        if (x-p.x)**2 + (y-p.y)**2 <= p.radius**2:
                            self.ref.fb.set_pixel(x, y, *p.rgba, z=p.depth)
            self.assertEqual(actual.color_buffer.tobytes(), self.ref.fb.color_buffer.tobytes())
            self.assertEqual(actual.depth_buffer.tobytes(), self.ref.fb.depth_buffer.tobytes())
            self.assertEqual(receipt["particle_instances"], len(particles))
