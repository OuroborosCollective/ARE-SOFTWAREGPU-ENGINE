"""Pure contract tests for the supported uniform-buffer descriptor slice."""
import sys
import unittest
from types import SimpleNamespace

vk = None
if sys.platform == "linux":
    try:
        import vulkan as vk
    except ModuleNotFoundError as exc:
        if exc.name != "vulkan":
            raise
    if vk is not None:
        from software_gpu.drivers.weighted_icd import (
            Rejected,
            descriptor_set_layout_spec,
            uniform_descriptor_range,
        )


@unittest.skipUnless(vk is not None, "real Linux Vulkan bindings required")
class DescriptorContractTests(unittest.TestCase):
    def layout_info(self, descriptor_type=None, binding=0, immutable=None):
        return SimpleNamespace(
            sType=vk.VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO,
            pNext=None,
            flags=0,
            bindingCount=1,
            pBindings=[SimpleNamespace(
                binding=binding,
                descriptorType=(descriptor_type if descriptor_type is not None
                                else vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER),
                descriptorCount=1,
                stageFlags=vk.VK_SHADER_STAGE_VERTEX_BIT,
                pImmutableSamplers=immutable,
            )],
        )

    def test_uniform_layout_is_admitted(self):
        specs = descriptor_set_layout_spec(self.layout_info())
        self.assertEqual(specs[0].descriptor_type,
                         vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER)

    def test_non_uniform_descriptor_type_is_rejected(self):
        with self.assertRaises(Rejected):
            descriptor_set_layout_spec(
                self.layout_info(vk.VK_DESCRIPTOR_TYPE_STORAGE_BUFFER))

    def test_immutable_sampler_is_rejected(self):
        with self.assertRaises(Rejected):
            descriptor_set_layout_spec(self.layout_info(immutable=[object()]))

    def test_duplicate_binding_is_rejected(self):
        info = self.layout_info()
        info.bindingCount = 2
        info.pBindings.append(info.pBindings[0])
        with self.assertRaises(Rejected):
            descriptor_set_layout_spec(info)

    def test_unbound_uniform_buffer_is_rejected(self):
        buffer = SimpleNamespace(
            kind="Buffer", mem=None, usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT,
            size=256,
        )
        with self.assertRaises(Rejected):
            uniform_descriptor_range(buffer, 0, 64)

    def test_uniform_descriptor_range_is_admitted(self):
        buffer = SimpleNamespace(
            kind="Buffer", mem=1, usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT,
            size=256,
        )
        self.assertEqual(uniform_descriptor_range(buffer, 64, 128), (64, 128))

    def test_uniform_descriptor_range_out_of_bounds_is_rejected(self):
        buffer = SimpleNamespace(
            kind="Buffer", mem=1, usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT,
            size=256,
        )
        with self.assertRaises(Rejected):
            uniform_descriptor_range(buffer, 192, 65)

    def test_storage_buffer_usage_is_rejected(self):
        buffer = SimpleNamespace(
            kind="Buffer", mem=1, usage=vk.VK_BUFFER_USAGE_STORAGE_BUFFER_BIT,
            size=256,
        )
        with self.assertRaises(Rejected):
            uniform_descriptor_range(buffer, 0, 64)
