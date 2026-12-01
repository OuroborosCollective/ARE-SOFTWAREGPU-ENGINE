"""Pure contract tests for the supported uniform-buffer descriptor slice."""
import os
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
            Driver, Rejected, key,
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


@unittest.skipUnless(vk is not None and os.environ.get("ARE_DESCRIPTOR_TEST_ICD"),
                     "requires the built ARE Vulkan ICD")
class DescriptorLifetimeTests(unittest.TestCase):
    def create(self, kind, info, parent):
        out = vk.ffi.new("Vk" + kind + "*")
        getattr(self.driver, "vkCreate" + kind)(parent, info, vk.ffi.NULL, out)
        return out[0]

    def setUp(self):
        self.driver = Driver(os.environ["ARE_DESCRIPTOR_TEST_ICD"])
        instance = vk.ffi.new("VkInstance*")
        self.driver.vkCreateInstance(vk.VkInstanceCreateInfo(), vk.ffi.NULL, instance)
        phys = vk.ffi.new("VkPhysicalDevice*")
        self.driver.vkEnumeratePhysicalDevices(instance[0], vk.ffi.new("uint32_t*", 1), phys)
        queue = vk.VkDeviceQueueCreateInfo(queueFamilyIndex=0, pQueuePriorities=[1.0])
        self.dev = self.create("Device", vk.VkDeviceCreateInfo(pQueueCreateInfos=[queue]), phys[0])
        uniform = vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER
        bindings = [vk.VkDescriptorSetLayoutBinding(binding=i, descriptorType=uniform,
                    descriptorCount=1, stageFlags=vk.VK_SHADER_STAGE_VERTEX_BIT) for i in (0, 1)]
        self.layout = self.create("DescriptorSetLayout",
                                  vk.VkDescriptorSetLayoutCreateInfo(pBindings=bindings), self.dev)
        size = vk.VkDescriptorPoolSize(type=uniform, descriptorCount=6)
        pool_info = vk.VkDescriptorPoolCreateInfo(maxSets=4, pPoolSizes=[size],
                                                  flags=vk.VK_DESCRIPTOR_POOL_CREATE_FREE_DESCRIPTOR_SET_BIT)
        self.pool = self.create("DescriptorPool", pool_info, self.dev)

    def allocate(self, count, out):
        info = vk.VkDescriptorSetAllocateInfo(descriptorPool=self.pool, pSetLayouts=[self.layout] * count)
        self.driver.vkAllocateDescriptorSets(self.dev, info, out)

    def test_write_then_ordered_copies_and_reset(self):
        sets = vk.ffi.new("VkDescriptorSet[3]")
        self.allocate(3, sets)
        # Initialization data is retained by the sets after layout destruction.
        self.driver.vkDestroyDescriptorSetLayout(self.dev, self.layout, vk.ffi.NULL)
        buf = self.create("Buffer", vk.VkBufferCreateInfo(size=128,
                          usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT), self.dev)
        mem = vk.ffi.new("VkDeviceMemory*")
        self.driver.vkAllocateMemory(self.dev, vk.VkMemoryAllocateInfo(allocationSize=128),
                                     vk.ffi.NULL, mem)
        self.driver.vkBindBufferMemory(self.dev, buf, mem[0], 0)
        infos = [vk.VkDescriptorBufferInfo(buffer=buf, offset=0, range=16),
                 vk.VkDescriptorBufferInfo(buffer=buf, offset=16, range=(1 << 64) - 1)]
        write = vk.VkWriteDescriptorSet(dstSet=sets[0], descriptorType=vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER,
                                        descriptorCount=2, pBufferInfo=infos,
                                        pImageInfo=[vk.VkDescriptorImageInfo()],
                                        pTexelBufferView=[vk.ffi.NULL])
        def copy(src, dst):
            return vk.VkCopyDescriptorSet(srcSet=src, dstSet=dst, descriptorCount=2)
        self.driver.vkUpdateDescriptorSets(self.dev, 1, [write], 2,
                                           [copy(sets[0], sets[1]), copy(sets[1], sets[2])])
        expected = {0: (key(buf), 0, 16), 1: (key(buf), 16, 112)}
        for handle in sets:
            self.assertEqual(self.driver.objects[key(handle)].descriptors, expected)
        self.driver.vkFreeDescriptorSets(self.dev, self.pool, 2, [vk.ffi.NULL, sets[0]])
        # Reset clears every object and returns both resource budgets.
        self.driver.vkResetDescriptorPool(self.dev, self.pool, 0)
        self.assertTrue(all(key(handle) not in self.driver.objects for handle in sets))
        pool = self.driver.objects[key(self.pool)]
        self.assertEqual((pool.allocated_sets, pool.used), (0, 0))

    def test_copy_from_undefined_binding_clears_destination(self):
        sets = vk.ffi.new("VkDescriptorSet[2]")
        self.allocate(2, sets)
        buf = self.create("Buffer", vk.VkBufferCreateInfo(size=16,
                          usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT), self.dev)
        mem = vk.ffi.new("VkDeviceMemory*")
        self.driver.vkAllocateMemory(self.dev, vk.VkMemoryAllocateInfo(allocationSize=16), vk.ffi.NULL, mem)
        self.driver.vkBindBufferMemory(self.dev, buf, mem[0], 0)
        write = vk.VkWriteDescriptorSet(dstSet=sets[1], descriptorType=vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER,
                                        pBufferInfo=[vk.VkDescriptorBufferInfo(buffer=buf, range=16)])
        self.driver.vkUpdateDescriptorSets(self.dev, 1, [write], 0, [])
        self.assertIn(0, self.driver.objects[key(sets[1])].descriptors)
        copy = vk.VkCopyDescriptorSet(srcSet=sets[0], dstSet=sets[1], descriptorCount=1)
        self.driver.vkUpdateDescriptorSets(self.dev, 0, [], 1, [copy])
        self.assertFalse(self.driver.objects[key(sets[1])].descriptors)

    def test_descriptor_capacity_failure_preserves_existing_sets(self):
        sets = vk.ffi.new("VkDescriptorSet[3]")
        self.allocate(3, sets)
        out = vk.ffi.new("VkDescriptorSet[1]", [sets[0]])
        with self.assertRaises(Rejected) as caught:
            self.allocate(1, out)
        self.assertEqual(caught.exception.args, (-1000069000,))
        self.assertFalse(out[0])
        self.assertTrue(all(key(handle) in self.driver.objects for handle in sets))

    def test_object_limit_mid_allocation_rolls_back(self):
        # Leave exactly one real object slot for a two-set request.
        info = vk.VkBufferCreateInfo(size=4, usage=vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT)
        buffer = vk.ffi.new("VkBuffer*")
        while len(self.driver.objects) < 65535:
            self.driver.vkCreateBuffer(self.dev, info, vk.ffi.NULL, buffer)
        before = set(self.driver.objects)
        out = vk.ffi.new("VkDescriptorSet[2]")
        with self.assertRaises(Rejected) as caught:
            self.allocate(2, out)
        self.assertEqual(caught.exception.args, (vk.VK_ERROR_OUT_OF_HOST_MEMORY,))
        self.assertEqual(set(self.driver.objects), before)
        self.assertFalse(any(out))
        pool = self.driver.objects[key(self.pool)]
        self.assertEqual((pool.allocated_sets, pool.used), (0, 0))
