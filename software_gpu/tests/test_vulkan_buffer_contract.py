"""Pure VkBufferCreateInfo usage admission contract."""
import unittest
import sys

vk = None
if sys.platform == "linux":
    try:
        import vulkan as vk
    except ModuleNotFoundError as exc:
        if exc.name != "vulkan":
            raise
    if vk is not None:
        from software_gpu.drivers.weighted_icd import Rejected, validate_buffer_usage


@unittest.skipUnless(vk is not None, "real Linux Vulkan bindings required")
class BufferUsageTests(unittest.TestCase):
    def test_uniform_buffer_usage_is_admitted(self):
        self.assertEqual(
            validate_buffer_usage(vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT),
            vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT,
        )

    def test_vertex_index_uniform_combination_is_admitted(self):
        usage = (vk.VK_BUFFER_USAGE_VERTEX_BUFFER_BIT
                 | vk.VK_BUFFER_USAGE_INDEX_BUFFER_BIT
                 | vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT)
        self.assertEqual(validate_buffer_usage(usage), usage)

    def test_unimplemented_storage_buffer_usage_is_rejected(self):
        with self.assertRaises(Rejected):
            validate_buffer_usage(vk.VK_BUFFER_USAGE_STORAGE_BUFFER_BIT)

    def test_zero_usage_is_rejected(self):
        with self.assertRaises(Rejected):
            validate_buffer_usage(0)
