"""Isolated Vulkan 1.0 headless triangle-list prototype, backed by ARE CPU draws.

Only the build-bound position/RGB shader pair is lowered. No implicit system
installation, display extension, arbitrary shader execution or Unity admission.
"""
from collections import namedtuple
import ctypes
import hashlib
import json
import math
import os
from threading import Condition, Lock
from time import monotonic_ns
from pathlib import Path
from types import MappingProxyType, SimpleNamespace

import numpy as np
import vulkan as vk

from software_gpu.drivers.clip_draws import record_clip_draws
from software_gpu.drivers.command_submission import submit_native_draws
from software_gpu.drivers.native_bridge import AREDriverBridge
from software_gpu.graphics.framebuffer import Framebuffer

ffi = vk.ffi
MAX_SAMPLERS = 4000
MAX_SAMPLER_LOD_BIAS = 2.0
# fullDrawIndexUint32 is not advertised; admit the Vulkan core minimum.
MAX_DRAW_INDEXED_INDEX_VALUE = 0x00FFFFFF
MAX_MEMORY = 128 * 1024 * 1024
SUPPORTED_BUFFER_USAGE = (vk.VK_BUFFER_USAGE_VERTEX_BUFFER_BIT |
                          vk.VK_BUFFER_USAGE_INDEX_BUFFER_BIT |
                          vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT)
RGBA, DEPTH = vk.VK_FORMAT_R8G8B8A8_UNORM, vk.VK_FORMAT_D32_SFLOAT
ImageSpec = namedtuple("ImageSpec", "width height format size")
SamplerSpec = namedtuple("SamplerSpec",
    "mag_filter min_filter mipmap_mode address_u address_v address_w "
    "lod_bias max_anisotropy compare_enable compare_op min_lod max_lod "
    "border_color unnormalized")
DescriptorBindingSpec = namedtuple("DescriptorBindingSpec",
    "binding descriptor_type descriptor_count stage_flags")

MAX_BOUND_DESCRIPTOR_SETS = 1
MAX_DESCRIPTOR_BINDINGS = 8
# vulkan 1.3.275.1 exposes this extension-derived VkResult as a positive magnitude.
OUT_OF_POOL_MEMORY = -abs(vk.VK_ERROR_OUT_OF_POOL_MEMORY)
DESCRIPTOR_STAGE_MASK = (vk.VK_SHADER_STAGE_VERTEX_BIT |
                          vk.VK_SHADER_STAGE_FRAGMENT_BIT)


def require(condition, result=vk.VK_ERROR_FEATURE_NOT_PRESENT):
    if not condition:
        raise Rejected(result)


class Rejected(Exception):
    pass


def key(ptr):
    return int(ffi.cast("uintptr_t", ptr))


def zero(ptr):
    ffi.buffer(ptr, ffi.sizeof(ffi.typeof(ptr).item))[:] = bytes(ffi.sizeof(ffi.typeof(ptr).item))


def enumerate_one(count, output, value):
    if not output:
        count[0] = 1
    elif count[0]:
        output[0] = value
        count[0] = 1
    else:
        return vk.VK_INCOMPLETE
    return vk.VK_SUCCESS


def image_spec(info):
    e = info.extent
    require(info.imageType == vk.VK_IMAGE_TYPE_2D and info.format in (RGBA, DEPTH)
            and info.tiling in (vk.VK_IMAGE_TILING_LINEAR, vk.VK_IMAGE_TILING_OPTIMAL)
            and e.depth == 1
            and 0 < e.width <= 4096 and 0 < e.height <= 4096 and e.width * e.height <= 4194304
            and info.mipLevels == info.arrayLayers == info.samples == 1,
            vk.VK_ERROR_FORMAT_NOT_SUPPORTED)
    return ImageSpec(e.width, e.height, info.format, e.width * e.height * 4)


def validate_buffer_usage(usage):
    """Admit only implemented Vulkan buffer usage bits."""
    usage = int(usage)
    require(usage and not usage & ~SUPPORTED_BUFFER_USAGE)
    return usage


def descriptor_set_layout_spec(info):
    """Validate the deliberately small descriptor-set layout contract."""
    require(info and info.sType == vk.VK_STRUCTURE_TYPE_DESCRIPTOR_SET_LAYOUT_CREATE_INFO
            and not info.pNext and not info.flags
            and 0 < info.bindingCount <= MAX_DESCRIPTOR_BINDINGS)
    bindings = {}
    for i in range(info.bindingCount):
        binding = info.pBindings[i]
        require(binding.binding >= 0 and binding.binding not in bindings
                and binding.descriptorType == vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER
                and binding.descriptorCount == 1
                and binding.stageFlags and not binding.stageFlags & ~DESCRIPTOR_STAGE_MASK
                and not binding.pImmutableSamplers)
        bindings[int(binding.binding)] = DescriptorBindingSpec(
            int(binding.binding), int(binding.descriptorType),
            int(binding.descriptorCount), int(binding.stageFlags))
    return MappingProxyType(bindings)


def uniform_descriptor_range(buffer, offset, descriptor_range):
    """Validate one VkDescriptorBufferInfo against an already-owned buffer."""
    offset, descriptor_range = int(offset), int(descriptor_range)
    if descriptor_range == vk.VK_WHOLE_SIZE or descriptor_range == (1 << 64) - 1:
        descriptor_range = int(buffer.size) - offset
    require(buffer.kind == "Buffer" and buffer.mem is not None
            and buffer.usage & vk.VK_BUFFER_USAGE_UNIFORM_BUFFER_BIT
            and offset >= 0 and offset % 4 == 0 and descriptor_range > 0
            and offset + descriptor_range <= buffer.size)
    return offset, descriptor_range


def sampler_spec(p):
    """Validated immutable Vulkan sampler state; no sampled-image feature claim.

    The currently advertised ICD does not permit sampled images or
    samplerAnisotropy. Storing actual sampler create parameters is a genuine
    object lifetime operation, not evidence of a texture shader path.
    """
    require(p and p.sType == vk.VK_STRUCTURE_TYPE_SAMPLER_CREATE_INFO
            and not p.pNext and not p.flags)
    filters = (vk.VK_FILTER_NEAREST, vk.VK_FILTER_LINEAR)
    mipmaps = (vk.VK_SAMPLER_MIPMAP_MODE_NEAREST, vk.VK_SAMPLER_MIPMAP_MODE_LINEAR)
    addresses = (vk.VK_SAMPLER_ADDRESS_MODE_REPEAT, vk.VK_SAMPLER_ADDRESS_MODE_MIRRORED_REPEAT,
                 vk.VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE, vk.VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_BORDER)
    colors = (vk.VK_BORDER_COLOR_FLOAT_TRANSPARENT_BLACK, vk.VK_BORDER_COLOR_INT_TRANSPARENT_BLACK,
              vk.VK_BORDER_COLOR_FLOAT_OPAQUE_BLACK, vk.VK_BORDER_COLOR_INT_OPAQUE_BLACK,
              vk.VK_BORDER_COLOR_FLOAT_OPAQUE_WHITE, vk.VK_BORDER_COLOR_INT_OPAQUE_WHITE)
    require(p.magFilter in filters and p.minFilter in filters and p.mipmapMode in mipmaps)
    require(p.addressModeU in addresses and p.addressModeV in addresses and p.addressModeW in addresses)
    require(not p.anisotropyEnable)
    if vk.VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_BORDER in (p.addressModeU, p.addressModeV, p.addressModeW):
        require(p.borderColor in colors)
    if p.compareEnable:
        require(vk.VK_COMPARE_OP_NEVER <= p.compareOp <= vk.VK_COMPARE_OP_ALWAYS)
    require(abs(p.mipLodBias) <= MAX_SAMPLER_LOD_BIAS
            and math.isfinite(float(p.minLod)) and math.isfinite(float(p.maxLod))
            and p.minLod <= p.maxLod)
    if p.unnormalizedCoordinates:
        clamps = (vk.VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_EDGE, vk.VK_SAMPLER_ADDRESS_MODE_CLAMP_TO_BORDER)
        require(p.minFilter == p.magFilter and p.mipmapMode == vk.VK_SAMPLER_MIPMAP_MODE_NEAREST
                and p.minLod == p.maxLod == 0 and p.addressModeU in clamps
                and p.addressModeV in clamps and not p.compareEnable)
    return SamplerSpec(int(p.magFilter), int(p.minFilter), int(p.mipmapMode),
                       int(p.addressModeU), int(p.addressModeV), int(p.addressModeW),
                       float(p.mipLodBias), float(p.maxAnisotropy),
                       bool(p.compareEnable), int(p.compareOp),
                       float(p.minLod), float(p.maxLod), int(p.borderColor),
                       bool(p.unnormalizedCoordinates))


def gather_indexed_vertices(vertex_data, vertex_byte_offset, index_data,
                            index_byte_offset, count, first_index, vertex_offset, index_type):
    """Decode actual bound VkIndexType bytes into exact position/RGB shader vertices.

    Must only be called on host-coherent bound memory at authoritative queue
    execution. No fake shader, descriptor or texture path.
    """
    require(index_type in (vk.VK_INDEX_TYPE_UINT16, vk.VK_INDEX_TYPE_UINT32))
    stride = 2 if index_type == vk.VK_INDEX_TYPE_UINT16 else 4
    require(isinstance(vertex_byte_offset, int) and vertex_byte_offset >= 0
            and vertex_byte_offset % 4 == 0
            and isinstance(index_byte_offset, int) and index_byte_offset >= 0
            and index_byte_offset % stride == 0
            and 0 <= count <= 600000 and first_index >= 0
            and count * stride <= len(index_data)
            and index_byte_offset + (first_index + count) * stride <= len(index_data)
            and vertex_byte_offset <= len(vertex_data))
    if count == 0:
        return np.empty((0, 6), dtype=np.float32)
    dtype = np.dtype("<u2") if stride == 2 else np.dtype("<u4")
    idx = np.frombuffer(index_data, dtype=dtype, count=count,
                        offset=index_byte_offset + first_index * stride).astype(np.int64)
    require(np.all(idx <= MAX_DRAW_INDEXED_INDEX_VALUE))
    idx += vertex_offset
    vertex_count = (len(vertex_data) - vertex_byte_offset) // 24
    require(vertex_count > 0 and np.all(idx >= 0) and np.all(idx < vertex_count))
    data = np.frombuffer(vertex_data, dtype=np.float32, count=vertex_count * 6,
                         offset=vertex_byte_offset).reshape(-1, 6)
    return data[idx]


class Driver:
    def __init__(self, path):
        self.binary = hashlib.sha256(Path(path).read_bytes()).hexdigest()
        self.bridge = AREDriverBridge(path, self.binary)
        self.shaders = {}
        for stage, name in [(vk.VK_SHADER_STAGE_VERTEX_BIT, "vert"), (vk.VK_SHADER_STAGE_FRAGMENT_BIT, "frag")]:
            read = getattr(self.bridge._lib, "are_" + name + "_sha")
            read.restype = ctypes.c_char_p
            self.shaders[read().decode("ascii")] = stage
        self.fences = Condition()
        self.objects = {}
        self.signatures = {}
        # Functions live in the SHA-pinned native ARE ICD image; no second XCB
        # connection or surrogate window is created by the Vulkan driver.
        lib = self.bridge._lib
        self.xcb_probe = lib.are_xcb_probe_surface
        self.xcb_probe.argtypes = (ctypes.c_void_p, ctypes.c_uint32,
                                  ctypes.POINTER(ctypes.c_uint32),
                                  ctypes.POINTER(ctypes.c_uint32),
                                  ctypes.POINTER(ctypes.c_uint32))
        self.xcb_probe.restype = ctypes.c_int
        self.xcb_visual = lib.are_xcb_visual_supported
        self.xcb_visual.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
        self.xcb_visual.restype = ctypes.c_int
        self.xcb_open_gc = lib.are_xcb_open_gc
        self.xcb_open_gc.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
        self.xcb_open_gc.restype = ctypes.c_uint32
        self.xcb_close_gc = lib.are_xcb_close_gc
        self.xcb_close_gc.argtypes = (ctypes.c_void_p, ctypes.c_uint32)
        self.xcb_close_gc.restype = None
        self.xcb_present = lib.are_xcb_present_and_readback
        self.xcb_present.argtypes = (ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32,
                                    ctypes.c_void_p, ctypes.c_uint64,
                                    ctypes.c_uint32, ctypes.c_uint32,
                                    ctypes.c_void_p, ctypes.c_uint64)
        self.xcb_present.restype = ctypes.c_int
        self.xcb_read_window = lib.are_xcb_read_window
        self.xcb_read_window.argtypes = (ctypes.c_void_p, ctypes.c_uint32,
                                         ctypes.c_void_p, ctypes.c_uint64,
                                         ctypes.POINTER(ctypes.c_uint32),
                                         ctypes.POINTER(ctypes.c_uint32))
        self.xcb_read_window.restype = ctypes.c_int

        def bind(name, result, *args):
            fn = getattr(lib, name)
            fn.argtypes, fn.restype = args, result
            return fn

        u32p, u64p = ctypes.POINTER(ctypes.c_uint32), ctypes.POINTER(ctypes.c_uint64)
        lookup_type = ctypes.CFUNCTYPE(ctypes.c_void_p, ctypes.c_char_p)
        instance_lookup = lookup_type(("are_vk_lookup_instance", lib))
        device_lookup = lookup_type(("are_vk_lookup_device", lib))
        self.native_bind_entries = bind("are_vk_device_bind_entries", None,
                                        ctypes.c_void_p, ctypes.c_void_p)
        self.native_bind_entries(ctypes.cast(instance_lookup, ctypes.c_void_p),
                                 ctypes.cast(device_lookup, ctypes.c_void_p))
        self.native_extension_admitted = bind("are_vk_device_extension_admitted", ctypes.c_int,
                                               ctypes.c_char_p, ctypes.c_int)
        self.native_device_create = bind("are_vk_device_core_create", ctypes.c_int,
                                         ctypes.c_uint64, u64p)
        self.native_device_destroy = bind("are_vk_device_core_destroy", ctypes.c_int,
                                          ctypes.c_uint64)
        self.native_device_live_bytes = bind("are_vk_device_core_live_bytes", ctypes.c_uint64,
                                             ctypes.c_uint64)
        self.native_device_live_objects = bind("are_vk_device_core_live_objects", ctypes.c_uint64,
                                               ctypes.c_uint64)
        self.native_queue_create = bind("are_vk_queue_core_create", ctypes.c_int,
                                        ctypes.c_uint64, u64p)
        self.native_queue_destroy = bind("are_vk_queue_core_destroy", ctypes.c_int,
                                         ctypes.c_uint64)
        self.native_begin_submit = bind("are_vk_queue_begin_submit", ctypes.c_int,
                                        ctypes.c_uint64, u64p)
        self.native_end_submit = bind("are_vk_queue_end_submit", ctypes.c_int,
                                      ctypes.c_uint64, ctypes.c_uint64)
        self.native_begin_present = bind("are_vk_queue_begin_present", ctypes.c_int,
                                         ctypes.c_uint64, u64p)
        self.native_end_present = bind("are_vk_queue_end_present", ctypes.c_int,
                                       ctypes.c_uint64, ctypes.c_uint64)
        self.native_swap_create = bind("are_vk_swapchain_create", ctypes.c_int,
                                       ctypes.c_uint64, ctypes.c_uint32, ctypes.c_uint32, u64p)
        self.native_swap_destroy = bind("are_vk_swapchain_destroy", ctypes.c_int,
                                        ctypes.c_uint64)
        self.native_swap_retire = bind("are_vk_swapchain_retire", ctypes.c_int,
                                       ctypes.c_uint64)
        self.native_swap_acquire = bind("are_vk_swapchain_acquire", ctypes.c_int,
                                        ctypes.c_uint64, u32p)
        self.native_swap_store = bind("are_vk_swapchain_store", ctypes.c_int,
                                      ctypes.c_uint64, ctypes.c_uint32,
                                      ctypes.c_void_p, ctypes.c_uint64,
                                      ctypes.c_void_p, ctypes.c_uint64)
        self.native_swap_presented = bind("are_vk_swapchain_presented", ctypes.c_int,
                                          ctypes.c_uint64, ctypes.c_uint32)

    def dispatch(self, name, *args):
        try:
            types = self.signatures.get(name)
            if types is None:
                types = self.signatures[name] = ffi.typeof("PFN_" + name).args
            values = [ffi.cast(t, a) if t.kind in ("pointer", "function") else a
                      for t, a in zip(types, args)]
            return getattr(self, name)(*values) or 0
        except (Rejected, KeyError, ValueError, MemoryError, OverflowError, IndexError) as exc:
            if os.getenv("ARE_VK_DIAGNOSTICS"):
                import sys
                print(name, repr(exc), file=sys.stderr, flush=True)
            if name.startswith("vkCmd") and args and args[0] in self.objects:
                self.objects[args[0]].invalid = True
            if isinstance(exc, Rejected):
                return exc.args[0]
            return vk.VK_ERROR_OUT_OF_HOST_MEMORY if isinstance(exc, MemoryError) else vk.VK_ERROR_DEVICE_LOST

    def new(self, kind, parent=None, **data):
        require(len(self.objects) < 65536, vk.VK_ERROR_TOO_MANY_OBJECTS)
        block = ffi.new("uintptr_t[2]", [0x01CDC0DE, 0])
        obj = SimpleNamespace(block=block, handle=ffi.cast("Vk" + kind, block),
                              kind=kind, parent=key(parent) if parent else 0, **data)
        self.objects[key(block)] = obj
        return obj

    def drop(self, handle):
        addr = key(handle)
        if not addr:
            return
        for child in [n for n, obj in self.objects.items() if obj.parent == addr]:
            self.drop(self.objects[child].handle)
        self.objects.pop(addr, None)

    def vkCreateInstance(self, p, alloc, out):
        require(not alloc and not p.enabledLayerCount)
        requested = {ffi.string(p.ppEnabledExtensionNames[i]).decode("ascii")
                     for i in range(p.enabledExtensionCount)}
        allowed = {vk.VK_KHR_SURFACE_EXTENSION_NAME, vk.VK_KHR_XCB_SURFACE_EXTENSION_NAME}
        # The Khronos loader may pass the same core extension name more than
        # once when the application also listed it. Names are a set here.
        require(requested <= allowed
                and all(self.native_extension_admitted(name.encode("ascii"), 0)
                        for name in requested)
                and (vk.VK_KHR_XCB_SURFACE_EXTENSION_NAME not in requested
                     or vk.VK_KHR_SURFACE_EXTENSION_NAME in requested),
                vk.VK_ERROR_EXTENSION_NOT_PRESENT)
        instance = self.new("Instance", extensions=requested)
        instance.phys = self.new("PhysicalDevice", instance.handle)
        out[0] = instance.handle

    def vkDestroyInstance(self, instance, alloc):
        self.drop(instance)

    def vkEnumerateInstanceExtensionProperties(self, layer, count, props):
        require(not layer, vk.VK_ERROR_LAYER_NOT_PRESENT)
        entries = tuple((name, spec) for name, spec in (
            (vk.VK_KHR_SURFACE_EXTENSION_NAME, vk.VK_KHR_SURFACE_SPEC_VERSION),
            (vk.VK_KHR_XCB_SURFACE_EXTENSION_NAME, vk.VK_KHR_XCB_SURFACE_SPEC_VERSION))
            if self.native_extension_admitted(name.encode("ascii"), 0))
        if not props:
            count[0] = len(entries)
            return
        limit = min(count[0], len(entries))
        for i in range(limit):
            props[i].extensionName = entries[i][0].encode("ascii")
            props[i].specVersion = entries[i][1]
        count[0] = limit
        return vk.VK_INCOMPLETE if limit < len(entries) else vk.VK_SUCCESS

    def vkEnumeratePhysicalDevices(self, instance, count, out):
        return enumerate_one(count, out, self.objects[key(instance)].phys.handle)

    # Native XCB surface operations. Never report WSI without a real client
    # connection, actual depth-24 TrueColor window and a writable X11 GC.
    def _surface(self, handle):
        surface = self.objects[key(handle)]
        require(surface.kind == "SurfaceKHR", vk.VK_ERROR_SURFACE_LOST_KHR)
        w, h, visual = (ctypes.c_uint32(), ctypes.c_uint32(), ctypes.c_uint32())
        require(self.xcb_probe(surface.connection, surface.window,
                               ctypes.byref(w), ctypes.byref(h),
                               ctypes.byref(visual)) == 0, vk.VK_ERROR_SURFACE_LOST_KHR)
        return surface, w.value, h.value, visual.value

    def vkGetPhysicalDeviceXcbPresentationSupportKHR(self, phys, family, connection, visual):
        if family != 0 or key(phys) not in self.objects:
            return 0
        return int(self.xcb_visual(key(connection), int(visual)) == 1)

    def vkCreateXcbSurfaceKHR(self, instance, p, alloc, out):
        require(not alloc and p.sType == vk.VK_STRUCTURE_TYPE_XCB_SURFACE_CREATE_INFO_KHR
                and not p.flags and key(instance) in self.objects
                and vk.VK_KHR_XCB_SURFACE_EXTENSION_NAME in self.objects[key(instance)].extensions,
                vk.VK_ERROR_EXTENSION_NOT_PRESENT)
        connection, window = key(p.connection), int(p.window)
        w, h, visual = (ctypes.c_uint32(), ctypes.c_uint32(), ctypes.c_uint32())
        require(self.xcb_probe(connection, window, ctypes.byref(w), ctypes.byref(h),
                               ctypes.byref(visual)) == 0, vk.VK_ERROR_SURFACE_LOST_KHR)
        gc = self.xcb_open_gc(connection, window)
        require(gc != 0, vk.VK_ERROR_SURFACE_LOST_KHR)
        out[0] = self.new("SurfaceKHR", instance, connection=connection,
                          window=window, gc=gc, width=w.value, height=h.value,
                          visual=visual.value).handle

    def vkDestroySurfaceKHR(self, instance, handle, alloc):
        if not handle:
            return
        surface = self.objects.get(key(handle))
        if surface and surface.kind == "SurfaceKHR" and surface.parent == key(instance):
            self.xcb_close_gc(surface.connection, surface.gc)
            self.drop(handle)

    def vkGetPhysicalDeviceSurfaceSupportKHR(self, phys, family, surface, out):
        require(key(phys) in self.objects and family == 0)
        self._surface(surface)
        out[0] = vk.VK_TRUE

    def vkGetPhysicalDeviceSurfaceCapabilitiesKHR(self, phys, surface, out):
        require(key(phys) in self.objects)
        _, w, h, _ = self._surface(surface)
        zero(out)
        out.minImageCount = out.maxImageCount = 2
        out.currentExtent.width = out.minImageExtent.width = out.maxImageExtent.width = w
        out.currentExtent.height = out.minImageExtent.height = out.maxImageExtent.height = h
        out.maxImageArrayLayers = 1
        out.supportedTransforms = out.currentTransform = vk.VK_SURFACE_TRANSFORM_IDENTITY_BIT_KHR
        out.supportedCompositeAlpha = vk.VK_COMPOSITE_ALPHA_OPAQUE_BIT_KHR
        out.supportedUsageFlags = vk.VK_IMAGE_USAGE_COLOR_ATTACHMENT_BIT

    def vkGetPhysicalDeviceSurfaceFormatsKHR(self, phys, surface, count, out):
        require(key(phys) in self.objects)
        self._surface(surface)
        if out and count[0]:
            out[0].format = RGBA
            out[0].colorSpace = vk.VK_COLOR_SPACE_SRGB_NONLINEAR_KHR
        return enumerate_one(count, out, out[0] if out and count[0] else ffi.NULL)

    def vkGetPhysicalDeviceSurfacePresentModesKHR(self, phys, surface, count, out):
        require(key(phys) in self.objects)
        self._surface(surface)
        if out and count[0]:
            out[0] = vk.VK_PRESENT_MODE_FIFO_KHR
        return enumerate_one(count, out, vk.VK_PRESENT_MODE_FIFO_KHR)

    def vkGetPhysicalDeviceProperties(self, phys, out):
        zero(out)
        out.apiVersion = vk.VK_API_VERSION_1_0
        out.driverVersion = 1
        out.deviceType = vk.VK_PHYSICAL_DEVICE_TYPE_CPU
        out.deviceName = b"ARE SoftwareGPU (experimental headless CPU)"
        ffi.memmove(out.pipelineCacheUUID, bytes.fromhex(self.binary)[:16], 16)
        lim = out.limits
        lim.maxImageDimension2D = lim.maxFramebufferWidth = lim.maxFramebufferHeight = 4096
        lim.maxSamplerAllocationCount = MAX_SAMPLERS
        lim.maxSamplerLodBias = MAX_SAMPLER_LOD_BIAS
        lim.maxDrawIndexedIndexValue = MAX_DRAW_INDEXED_INDEX_VALUE
        lim.maxMemoryAllocationCount = 512
        lim.maxBoundDescriptorSets = MAX_BOUND_DESCRIPTOR_SETS
        lim.maxPerStageDescriptorUniformBuffers = MAX_DESCRIPTOR_BINDINGS
        lim.maxDescriptorSetUniformBuffers = MAX_DESCRIPTOR_BINDINGS
        lim.minUniformBufferOffsetAlignment = 4
        lim.maxUniformBufferRange = MAX_MEMORY
        lim.maxVertexInputAttributes = 2
        lim.maxVertexInputBindings = 1
        lim.maxVertexInputBindingStride = 24
        lim.maxVertexInputAttributeOffset = 12
        lim.maxVertexOutputComponents = 64
        lim.maxFragmentInputComponents = 64
        lim.maxFragmentOutputAttachments = lim.maxColorAttachments = 1
        lim.maxPerStageResources = lim.maxPerStageDescriptorUniformBuffers + lim.maxColorAttachments
        lim.maxViewports = lim.maxFramebufferLayers = 1
        lim.maxViewportDimensions[0] = lim.maxViewportDimensions[1] = 4096
        lim.viewportBoundsRange[1] = 4096
        lim.framebufferColorSampleCounts = lim.framebufferDepthSampleCounts = 1
        lim.minMemoryMapAlignment = lim.nonCoherentAtomSize = 1

    def vkGetPhysicalDeviceFeatures(self, phys, out):
        zero(out)

    def vkGetPhysicalDeviceMemoryProperties(self, phys, out):
        zero(out)
        out.memoryTypeCount = out.memoryHeapCount = 1
        out.memoryTypes[0].propertyFlags = (vk.VK_MEMORY_PROPERTY_HOST_VISIBLE_BIT |
            vk.VK_MEMORY_PROPERTY_HOST_COHERENT_BIT | vk.VK_MEMORY_PROPERTY_DEVICE_LOCAL_BIT)
        out.memoryHeaps[0].size = MAX_MEMORY
        out.memoryHeaps[0].flags = vk.VK_MEMORY_HEAP_DEVICE_LOCAL_BIT

    def vkGetPhysicalDeviceQueueFamilyProperties(self, phys, count, out):
        if out and count[0]:
            zero(out)
            out[0].queueFlags = vk.VK_QUEUE_GRAPHICS_BIT
            out[0].queueCount = 1
            e = out[0].minImageTransferGranularity
            e.width = e.height = e.depth = 1
        if not out or count[0]:
            count[0] = 1

    def vkGetPhysicalDeviceFormatProperties(self, phys, fmt, out):
        zero(out)
        if fmt == RGBA:
            out.linearTilingFeatures = vk.VK_FORMAT_FEATURE_COLOR_ATTACHMENT_BIT
            out.optimalTilingFeatures = vk.VK_FORMAT_FEATURE_COLOR_ATTACHMENT_BIT
        elif fmt == DEPTH:
            out.linearTilingFeatures = vk.VK_FORMAT_FEATURE_DEPTH_STENCIL_ATTACHMENT_BIT
            out.optimalTilingFeatures = vk.VK_FORMAT_FEATURE_DEPTH_STENCIL_ATTACHMENT_BIT
        elif fmt == vk.VK_FORMAT_R32G32B32_SFLOAT:
            out.bufferFeatures = vk.VK_FORMAT_FEATURE_VERTEX_BUFFER_BIT

    def vkGetPhysicalDeviceImageFormatProperties(self, phys, fmt, typ, tile, usage, flags, out):
        zero(out)
        allowed = {RGBA: vk.VK_IMAGE_USAGE_COLOR_ATTACHMENT_BIT,
                   DEPTH: vk.VK_IMAGE_USAGE_DEPTH_STENCIL_ATTACHMENT_BIT}.get(fmt, 0)
        require(allowed and typ == vk.VK_IMAGE_TYPE_2D and tile in
                (vk.VK_IMAGE_TILING_LINEAR, vk.VK_IMAGE_TILING_OPTIMAL)
                and not flags and not usage & ~allowed, vk.VK_ERROR_FORMAT_NOT_SUPPORTED)
        out.maxExtent.width = out.maxExtent.height = 4096
        out.maxExtent.depth = out.maxMipLevels = out.maxArrayLayers = out.sampleCounts = 1
        out.maxResourceSize = 4194304 * 4

    def vkGetPhysicalDeviceSparseImageFormatProperties(self, phys, fmt, typ, smp, usage, tile, count, out):
        count[0] = 0

    def vkEnumerateDeviceExtensionProperties(self, phys, layer, count, props):
        require(not layer and key(phys) in self.objects, vk.VK_ERROR_LAYER_NOT_PRESENT)
        name = vk.VK_KHR_SWAPCHAIN_EXTENSION_NAME.encode("ascii")
        admitted = self.native_extension_admitted(name, 1)
        if not props:
            count[0] = int(admitted)
            return
        if not admitted:
            count[0] = 0
            return vk.VK_SUCCESS
        if count[0]:
            props[0].extensionName = vk.VK_KHR_SWAPCHAIN_EXTENSION_NAME.encode("ascii")
            props[0].specVersion = vk.VK_KHR_SWAPCHAIN_SPEC_VERSION
            count[0] = 1
            return
        return vk.VK_INCOMPLETE

    def vkCreateDevice(self, phys, p, alloc, out):
        require(not alloc and p.queueCreateInfoCount == 1)
        extensions = {ffi.string(p.ppEnabledExtensionNames[i]).decode("ascii")
                      for i in range(p.enabledExtensionCount)}
        require(len(extensions) == p.enabledExtensionCount and
                extensions <= {vk.VK_KHR_SWAPCHAIN_EXTENSION_NAME},
                vk.VK_ERROR_EXTENSION_NOT_PRESENT)
        require(all(self.native_extension_admitted(name.encode("ascii"), 1)
                    for name in extensions), vk.VK_ERROR_EXTENSION_NOT_PRESENT)
        q = p.pQueueCreateInfos[0]
        require(q.queueFamilyIndex == 0 and q.queueCount == 1 and not q.flags)
        if p.pEnabledFeatures:
            require(not any(bytes(ffi.buffer(p.pEnabledFeatures))))
        device_core = ctypes.c_uint64()
        require(self.native_device_create(MAX_MEMORY, ctypes.byref(device_core)) == 0,
                vk.VK_ERROR_OUT_OF_DEVICE_MEMORY)
        queue_core = ctypes.c_uint64()
        if self.native_queue_create(device_core.value, ctypes.byref(queue_core)) != 0:
            self.native_device_destroy(device_core.value)
            return vk.VK_ERROR_INITIALIZATION_FAILED
        device = None
        try:
            # Wrapper creation can fail too (object cap): both native cores
            # must be released on EVERY failure after their creation.
            device = self.new("Device", phys, allocated=0, allocations=0,
                              extensions=extensions, sampler_count=0,
                              sampler_lock=Lock(), native_core=device_core.value)
            device.queue = self.new("Queue", device.handle, native_core=queue_core.value)
        except BaseException:
            if device is not None:
                self.drop(device.handle)
            self.native_queue_destroy(queue_core.value)
            self.native_device_destroy(device_core.value)
            raise
        out[0] = device.handle

    def vkDestroyDevice(self, dev, alloc):
        device = self.objects[key(dev)]
        self.native_queue_destroy(device.queue.native_core)
        self.drop(dev)
        self.native_device_destroy(device.native_core)

    def vkGetDeviceQueue(self, dev, family, index, out):
        require(family == index == 0)
        out[0] = self.objects[key(dev)].queue.handle

    def vkCreateSwapchainKHR(self, dev, p, alloc, out):
        device = self.objects[key(dev)]
        require(device.kind == "Device" and not alloc and not p.flags
                and p.sType == vk.VK_STRUCTURE_TYPE_SWAPCHAIN_CREATE_INFO_KHR
                and vk.VK_KHR_SWAPCHAIN_EXTENSION_NAME in device.extensions,
                vk.VK_ERROR_EXTENSION_NOT_PRESENT)
        surface, w, h, visual = self._surface(p.surface)
        phys = self.objects[device.parent]
        require(surface.parent == phys.parent and
                getattr(surface, "active_swapchain", None) is None,
                vk.VK_ERROR_NATIVE_WINDOW_IN_USE_KHR)
        require(p.minImageCount == 2 and p.imageFormat == RGBA
                and p.imageColorSpace == vk.VK_COLOR_SPACE_SRGB_NONLINEAR_KHR
                and (p.imageExtent.width,p.imageExtent.height) == (w,h)
                and p.imageArrayLayers == 1
                and p.imageUsage == vk.VK_IMAGE_USAGE_COLOR_ATTACHMENT_BIT
                and p.imageSharingMode == vk.VK_SHARING_MODE_EXCLUSIVE
                and p.queueFamilyIndexCount == 0
                and p.preTransform == vk.VK_SURFACE_TRANSFORM_IDENTITY_BIT_KHR
                and p.compositeAlpha == vk.VK_COMPOSITE_ALPHA_OPAQUE_BIT_KHR
                and p.presentMode == vk.VK_PRESENT_MODE_FIFO_KHR
                and p.clipped == vk.VK_TRUE and not p.oldSwapchain,
                vk.VK_ERROR_INITIALIZATION_FAILED)
        size = int(w)*int(h)*4
        require(2*size <= MAX_MEMORY-device.allocated, vk.VK_ERROR_OUT_OF_DEVICE_MEMORY)
        native_swap = ctypes.c_uint64()
        require(self.native_swap_create(device.native_core, w, h,
                                        ctypes.byref(native_swap)) == 0,
                vk.VK_ERROR_OUT_OF_DEVICE_MEMORY)
        spec=ImageSpec(w,h,RGBA,size)
        swap = None
        try:
            # Wrapper creation can fail too (object cap): the native swapchain
            # must be released on EVERY failure after native_swap_create.
            swap=self.new("SwapchainKHR", dev, surface=key(p.surface), images=[], width=w,
                          height=h, retired=False, native_core=native_swap.value)
            for _ in range(2):
                mem=self.new("DeviceMemory", swap.handle, data=bytearray(size), mapped=False)
                img=self.new("Image", swap.handle, spec=spec, size=size,
                             mem=key(mem.handle), offset=0, swapchain=key(swap.handle),
                             acquired=False, rendered=False, depth_snapshot=None,
                             layout=vk.VK_IMAGE_LAYOUT_UNDEFINED)
                swap.images.append(key(img.handle))
        except BaseException:
            self.native_swap_destroy(native_swap.value)
            if swap is not None:
                self.drop(swap.handle)
            raise
        device.allocated += 2*size
        surface.active_swapchain = key(swap.handle)
        out[0] = swap.handle

    def vkDestroySwapchainKHR(self, dev, handle, alloc):
        if not handle:
            return
        obj = self.objects.get(key(handle))
        if obj and obj.kind == "SwapchainKHR" and obj.parent == key(dev):
            self.native_swap_destroy(obj.native_core)
            surface = self.objects.get(obj.surface)
            if surface and getattr(surface, "active_swapchain", 0) == key(handle):
                surface.active_swapchain = None
            self.objects[key(dev)].allocated -= 2*obj.width*obj.height*4
            self.drop(handle)
            with self.fences:
                self.fences.notify_all()

    def vkGetSwapchainImagesKHR(self, dev, handle, count, out):
        swap = self.objects[key(handle)]
        require(swap.kind == "SwapchainKHR" and swap.parent == key(dev))
        if not out:
            count[0] = len(swap.images)
            return
        limit = min(int(count[0]), len(swap.images))
        for i in range(limit):
            out[i] = self.objects[swap.images[i]].handle
        count[0] = limit
        return vk.VK_INCOMPLETE if limit < len(swap.images) else vk.VK_SUCCESS

    def vkAcquireNextImageKHR(self, dev, handle, timeout, semaphore, fence, out):
        swap = self.objects[key(handle)]
        require(swap.kind == "SwapchainKHR" and swap.parent == key(dev) and (semaphore or fence))
        _,w,h,_ = self._surface(self.objects[swap.surface].handle)
        if (w,h) != (swap.width,swap.height):
            self.native_swap_retire(swap.native_core)
            return vk.VK_ERROR_OUT_OF_DATE_KHR
        sem = self.objects[key(semaphore)] if semaphore else None
        f = self.objects[key(fence)] if fence else None
        require((sem is None or (sem.kind=="Semaphore" and sem.parent == key(dev) and not sem.signaled))
                and (f is None or (f.kind=="Fence" and f.parent == key(dev) and not f.signaled)))
        timeout = int(timeout)
        # Vulkan: timeout 0 never blocks (VK_NOT_READY), a finite timeout waits
        # for a released image and then reports VK_TIMEOUT, UINT64_MAX blocks.
        deadline = monotonic_ns() + timeout if timeout != 2**64-1 else None
        with self.fences:
            while True:
                acquired = ctypes.c_uint32()
                status = self.native_swap_acquire(swap.native_core, ctypes.byref(acquired))
                if status == 0:
                    img = self.objects[swap.images[acquired.value]]
                    img.acquired, img.rendered = True, False
                    img.depth_snapshot = None
                    img.layout = vk.VK_IMAGE_LAYOUT_UNDEFINED
                    out[0] = acquired.value
                    if sem: sem.signaled = True
                    if f: f.signaled = True
                    self.fences.notify_all()
                    return vk.VK_SUCCESS
                if status == 3:  # every image is held by the application
                    if timeout == 0:
                        return vk.VK_NOT_READY
                    if deadline is None:
                        remaining = 3600 * 10**9
                    else:
                        remaining = deadline - monotonic_ns()
                        if remaining <= 0:
                            return vk.VK_TIMEOUT
                    # Present and swapchain destruction notify this condition;
                    # wait() releases the lock (and the GIL) for other threads.
                    self.fences.wait(min(remaining / 1e9, 3600))
                    if self.objects.get(key(handle)) is not swap:
                        return vk.VK_ERROR_OUT_OF_DATE_KHR
                    continue
                if status == 6:
                    return vk.VK_ERROR_OUT_OF_DATE_KHR
                return vk.VK_ERROR_DEVICE_LOST

    def vkQueuePresentKHR(self, queue, p):
        q=self.objects[key(queue)]
        require(q.kind == "Queue" and p.swapchainCount == 1)
        swap=self.objects[key(p.pSwapchains[0])]
        require(swap.kind == "SwapchainKHR" and swap.parent == q.parent)
        index=int(p.pImageIndices[0])
        require(0<=index<len(swap.images))
        img=self.objects[swap.images[index]]
        require(img.acquired and img.rendered and img.layout == vk.VK_IMAGE_LAYOUT_PRESENT_SRC_KHR)
        waits=[self.objects[key(p.pWaitSemaphores[i])] for i in range(p.waitSemaphoreCount)]
        require(all(sem.kind=="Semaphore" and sem.parent==q.parent and sem.signaled for sem in waits))
        surface,w,h,_=self._surface(self.objects[swap.surface].handle)
        if (w,h)!=(swap.width,swap.height):
            self.native_swap_retire(swap.native_core)
            return vk.VK_ERROR_OUT_OF_DATE_KHR
        sequence = ctypes.c_uint64()
        require(self.native_begin_present(q.native_core, ctypes.byref(sequence)) == 0,
                vk.VK_ERROR_DEVICE_LOST)
        try:
            raw=bytes(self.view(img))
            require(len(raw)==swap.width*swap.height*4)
            require(all(raw[i]==255 for i in range(3,len(raw),4)))
            # Owned copy captured when the frame was rendered: the application
            # may legally destroy its depth attachment before presenting.
            depth = img.depth_snapshot
            require(depth is not None and len(depth) == swap.width*swap.height*4)
            status = self.native_swap_store(swap.native_core, index, raw, len(raw),
                                            depth, len(depth)//4)
            if status == 6:
                return vk.VK_ERROR_OUT_OF_DATE_KHR
            # A budget failure happens before anything is committed: the image
            # stays acquired and the wait semaphores stay signaled, so it is a
            # retryable host-memory error, never device loss.
            require(status != 5, vk.VK_ERROR_OUT_OF_HOST_MEMORY)
            require(status == 0, vk.VK_ERROR_DEVICE_LOST)
            input_buffer=ctypes.create_string_buffer(raw)
            actual=ctypes.create_string_buffer(len(raw))
            status=self.xcb_present(surface.connection,surface.window,surface.gc,
                                    input_buffer,len(raw),swap.width,swap.height,
                                    actual,len(raw))
            if status==3:
                return vk.VK_ERROR_OUT_OF_DATE_KHR
            if status:
                return vk.VK_ERROR_SURFACE_LOST_KHR
            require(actual.raw == raw, vk.VK_ERROR_DEVICE_LOST)
            require(self.native_swap_presented(swap.native_core, index) == 0,
                    vk.VK_ERROR_DEVICE_LOST)
            img.acquired = img.rendered = False
            img.depth_snapshot = None
            for sem in waits:
                sem.signaled = False
            if p.pResults:
                p.pResults[0] = vk.VK_SUCCESS
            if os.getenv("ARE_VK_RECEIPTS"):
                record={"event":"vkQueuePresentKHR/xcb-native", "driver_sha256":self.binary,
                        "width":swap.width,"height":swap.height,
                        "vk_image_sha256":hashlib.sha256(raw).hexdigest(),
                        "xcb_get_image_sha256":hashlib.sha256(actual.raw).hexdigest()}
                try:
                    with open(os.environ["ARE_VK_RECEIPTS"],"a",encoding="utf8") as fp:
                        fp.write(json.dumps(record,sort_keys=True)+"\n")
                except OSError:
                    pass
            with self.fences:
                self.fences.notify_all()
        finally:
            require(self.native_end_present(q.native_core, sequence.value) == 0,
                    vk.VK_ERROR_DEVICE_LOST)
        return vk.VK_SUCCESS

    def vkDeviceWaitIdle(self, dev):
        require(key(dev) in self.objects)

    vkQueueWaitIdle = vkDeviceWaitIdle

    def vkAllocateMemory(self, dev, p, alloc, out):
        device = self.objects[key(dev)]
        require(not alloc and p.memoryTypeIndex == 0 and 0 < p.allocationSize <= MAX_MEMORY - device.allocated
                and device.allocations < 512, vk.VK_ERROR_OUT_OF_DEVICE_MEMORY)
        data = bytearray(p.allocationSize)
        out[0] = self.new("DeviceMemory", dev, data=data, mapped=False).handle
        device.allocated += len(data)
        device.allocations += 1

    def vkFreeMemory(self, dev, handle, alloc):
        if handle:
            self.objects[key(dev)].allocated -= len(self.objects[key(handle)].data)
            self.objects[key(dev)].allocations -= 1
            self.drop(handle)

    def vkMapMemory(self, dev, handle, offset, size, flags, out):
        mem = self.objects[key(handle)]
        require(not mem.mapped and flags == 0 and offset < len(mem.data)
                and (size == 2**64-1 or 0 < size <= len(mem.data)-offset), vk.VK_ERROR_MEMORY_MAP_FAILED)
        out[0] = ffi.cast("char *", ffi.from_buffer(mem.data)) + offset
        mem.mapped = True

    def vkUnmapMemory(self, dev, handle):
        self.objects[key(handle)].mapped = False

    def vkCreateSampler(self, dev, p, alloc, out):
        # VkSampler is an actual owned, immutable Vulkan resource. No
        # descriptor/texture sampling is implied while those are unsupported.
        out[0] = ffi.NULL
        device = self.objects[key(dev)]
        require(device.kind == "Device" and not alloc)
        spec = sampler_spec(p)
        with device.sampler_lock:
            require(device.sampler_count < MAX_SAMPLERS, vk.VK_ERROR_TOO_MANY_OBJECTS)
            out[0] = self.new("Sampler", dev, spec=spec).handle
            device.sampler_count += 1

    def vkDestroySampler(self, dev, handle, alloc):
        require(key(dev) in self.objects and not alloc)
        if not handle:
            return
        sampler = self.objects[key(handle)]
        require(sampler.kind == "Sampler" and sampler.parent == key(dev))
        device = self.objects[key(dev)]
        with device.sampler_lock:
            del self.objects[key(handle)]  # Samplers own no child objects.
            device.sampler_count -= 1

    def vkCreateBuffer(self, dev, p, alloc, out):
        usage = validate_buffer_usage(p.usage)
        require(not alloc and not p.pNext and not p.flags and 0 < p.size <= MAX_MEMORY and
                p.sharingMode == vk.VK_SHARING_MODE_EXCLUSIVE)
        out[0] = self.new("Buffer", dev, size=int(p.size), usage=usage, mem=None).handle

    def vkCreateDescriptorSetLayout(self, dev, p, alloc, out):
        require(not alloc and key(dev) in self.objects
                and self.objects[key(dev)].kind == "Device")
        bindings = descriptor_set_layout_spec(p)
        out[0] = self.new("DescriptorSetLayout", dev, bindings=bindings).handle

    def vkDestroyDescriptorSetLayout(self, dev, handle, alloc):
        require(not alloc and key(dev) in self.objects)
        if not handle:
            return
        layout = self.objects.get(key(handle))
        require(layout and layout.kind == "DescriptorSetLayout" and layout.parent == key(dev))
        self.drop(handle)

    def vkCreateDescriptorPool(self, dev, p, alloc, out):
        require(not alloc and key(dev) in self.objects
                and self.objects[key(dev)].kind == "Device"
                and p.sType == vk.VK_STRUCTURE_TYPE_DESCRIPTOR_POOL_CREATE_INFO
                and not p.pNext
                and not p.flags & ~vk.VK_DESCRIPTOR_POOL_CREATE_FREE_DESCRIPTOR_SET_BIT
                and 0 < p.maxSets <= 64
                and p.poolSizeCount > 0)
        capacity = 0
        for i in range(p.poolSizeCount):
            size = p.pPoolSizes[i]
            require(size.type == vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER
                    and size.descriptorCount > 0)
            capacity += size.descriptorCount
        out[0] = self.new("DescriptorPool", dev, flags=int(p.flags), max_sets=int(p.maxSets),
                          capacity=capacity, allocated_sets=0, used=0).handle

    def vkDestroyDescriptorPool(self, dev, handle, alloc):
        require(not alloc and key(dev) in self.objects)
        if not handle:
            return
        pool = self.objects.get(key(handle))
        require(pool and pool.kind == "DescriptorPool" and pool.parent == key(dev))
        self.drop(handle)

    def vkResetDescriptorPool(self, dev, handle, flags):
        pool_key = key(handle)
        pool = self.objects[pool_key]
        require(pool.kind == "DescriptorPool" and pool.parent == key(dev) and not flags)
        for addr in [addr for addr, obj in self.objects.items() if obj.parent == pool_key]:
            del self.objects[addr]
        pool.allocated_sets = pool.used = 0

    def vkAllocateDescriptorSets(self, dev, p, out):
        for i in range(p.descriptorSetCount):
            out[i] = ffi.NULL
        require(key(dev) in self.objects and not p.pNext
                and p.sType == vk.VK_STRUCTURE_TYPE_DESCRIPTOR_SET_ALLOCATE_INFO
                and p.descriptorSetCount > 0)
        pool = self.objects[key(p.descriptorPool)]
        require(pool.kind == "DescriptorPool" and pool.parent == key(dev))
        require(pool.allocated_sets + p.descriptorSetCount <= pool.max_sets,
                OUT_OF_POOL_MEMORY)
        layouts = []
        needed = 0
        for i in range(p.descriptorSetCount):
            layout = self.objects.get(key(p.pSetLayouts[i]))
            require(layout and layout.kind == "DescriptorSetLayout" and layout.parent == key(dev))
            layouts.append(layout.bindings)
            needed += len(layout.bindings)
        require(pool.used + needed <= pool.capacity, OUT_OF_POOL_MEMORY)
        try:
            for i, bindings in enumerate(layouts):
                out[i] = self.new("DescriptorSet", pool.handle, bindings=bindings, descriptors={}).handle
        except (MemoryError, Rejected) as exc:
            for i in range(len(layouts)):
                if out[i]:
                    del self.objects[key(out[i])]
                    out[i] = ffi.NULL
            if isinstance(exc, Rejected) and exc.args[0] == vk.VK_ERROR_TOO_MANY_OBJECTS:
                raise Rejected(vk.VK_ERROR_OUT_OF_HOST_MEMORY) from exc
            raise
        pool.allocated_sets += p.descriptorSetCount
        pool.used += needed

    def vkFreeDescriptorSets(self, dev, pool_handle, count, sets):
        pool = self.objects[key(pool_handle)]
        require(pool.kind == "DescriptorPool" and pool.parent == key(dev)
                and pool.flags & vk.VK_DESCRIPTOR_POOL_CREATE_FREE_DESCRIPTOR_SET_BIT)
        handles = [sets[i] for i in range(count) if sets[i]]
        require(len({key(handle) for handle in handles}) == len(handles))
        for handle in handles:
            descriptor_set = self.objects[key(handle)]
            require(descriptor_set.kind == "DescriptorSet" and descriptor_set.parent == key(pool_handle))
        for handle in handles:
            descriptor_set = self.objects.pop(key(handle))
            pool.used -= len(descriptor_set.bindings)
            pool.allocated_sets -= 1
        return vk.VK_SUCCESS

    def descriptor_span(self, dev, handle, binding, element, count):
        descriptor_set = self.objects.get(key(handle))
        require(descriptor_set and descriptor_set.kind == "DescriptorSet"
                and self.objects[descriptor_set.parent].parent == key(dev)
                and element == 0 and 0 < count <= len(descriptor_set.bindings))
        first = descriptor_set.bindings.get(binding)
        require(first is not None)
        # All admitted bindings contain a single uniform buffer. A multi-element
        # update may spill across consecutive bindings with matching stage flags.
        span = range(binding, binding + count)
        for number in span:
            spec = descriptor_set.bindings.get(number)
            require(spec and spec.stage_flags == first.stage_flags)
        return descriptor_set.descriptors, span

    def vkUpdateDescriptorSets(self, dev, write_count, writes, copy_count, copies):
        require(key(dev) in self.objects)
        for i in range(write_count):
            write = writes[i]
            require(write.sType == vk.VK_STRUCTURE_TYPE_WRITE_DESCRIPTOR_SET and not write.pNext
                    and write.descriptorType == vk.VK_DESCRIPTOR_TYPE_UNIFORM_BUFFER
                    and write.pBufferInfo)
            dest, span = self.descriptor_span(dev, write.dstSet, write.dstBinding,
                                              write.dstArrayElement, write.descriptorCount)
            for index, number in enumerate(span):
                info = write.pBufferInfo[index]
                buffer = self.objects.get(key(info.buffer))
                require(buffer and buffer.parent == key(dev))
                offset, size = uniform_descriptor_range(buffer, info.offset, info.range)
                dest[number] = (key(info.buffer), offset, size)
        for i in range(copy_count):
            copy = copies[i]
            require(copy.sType == vk.VK_STRUCTURE_TYPE_COPY_DESCRIPTOR_SET and not copy.pNext)
            src, src_span = self.descriptor_span(dev, copy.srcSet, copy.srcBinding,
                                                 copy.srcArrayElement, copy.descriptorCount)
            dst, dst_span = self.descriptor_span(dev, copy.dstSet, copy.dstBinding,
                                                 copy.dstArrayElement, copy.descriptorCount)
            require(src is not dst or src_span.stop <= dst_span.start or dst_span.stop <= src_span.start)
            for source, target in zip(src_span, dst_span):
                if source in src:
                    dst[target] = src[source]
                else:
                    dst.pop(target, None)

    def vkCmdBindDescriptorSets(self, handle, point, layout_handle, first_set, count,
                                sets, dynamic_count, dynamic_offsets):
        cmd = self.objects[key(handle)]
        pipeline_layout = self.objects.get(key(layout_handle))
        require(cmd.state == "recording" and point == vk.VK_PIPELINE_BIND_POINT_GRAPHICS
                and first_set == 0 and count == 1 and dynamic_count == 0
                and pipeline_layout
                and pipeline_layout.kind == "PipelineLayout"
                and pipeline_layout.parent == self.objects[cmd.parent].parent)
        descriptor_set = self.objects.get(key(sets[0]))
        pool = self.objects.get(descriptor_set.parent) if descriptor_set else None
        require(descriptor_set and descriptor_set.kind == "DescriptorSet"
                and pool and pool.kind == "DescriptorPool"
                and pool.parent == pipeline_layout.parent
                and pipeline_layout.set_layouts == (descriptor_set.bindings,))
        cmd.descriptor_binding = key(sets[0])

    def vkCreateImage(self, dev, p, alloc, out):
        spec = image_spec(p)
        expected = vk.VK_IMAGE_USAGE_COLOR_ATTACHMENT_BIT if p.format == RGBA else vk.VK_IMAGE_USAGE_DEPTH_STENCIL_ATTACHMENT_BIT
        require(not alloc and not p.flags and p.usage == expected and p.sharingMode == vk.VK_SHARING_MODE_EXCLUSIVE)
        out[0] = self.new("Image", dev, spec=spec, size=spec.size, mem=None).handle

    def vkGetBufferMemoryRequirements(self, dev, buf, out):
        out.size = self.objects[key(buf)].size
        out.alignment = 4
        out.memoryTypeBits = 1

    vkGetImageMemoryRequirements = vkGetBufferMemoryRequirements

    def vkBindBufferMemory(self, dev, handle, memory, offset):
        obj, mem = self.objects[key(handle)], self.objects[key(memory)]
        require(obj.parent == mem.parent == key(dev) and not obj.mem and offset % 4 == 0 and
                offset + obj.size <= len(mem.data))
        obj.mem, obj.offset = key(memory), offset

    vkBindImageMemory = vkBindBufferMemory

    def vkGetImageSubresourceLayout(self, dev, img, sub, out):
        obj = self.objects[key(img)]
        zero(out)
        out.size = out.depthPitch = out.arrayPitch = obj.size
        out.rowPitch = obj.spec.width * 4

    def vkCreateImageView(self, dev, p, alloc, out):
        image = self.objects[key(p.image)]
        rng = p.subresourceRange
        require(not alloc and not p.flags and p.viewType == vk.VK_IMAGE_VIEW_TYPE_2D and p.format == image.spec.format
                and rng.baseMipLevel == rng.baseArrayLayer == 0 and rng.levelCount == rng.layerCount == 1
                and rng.aspectMask == (vk.VK_IMAGE_ASPECT_COLOR_BIT if p.format == RGBA else vk.VK_IMAGE_ASPECT_DEPTH_BIT)
                and all(getattr(p.components,k) == vk.VK_COMPONENT_SWIZZLE_IDENTITY for k in "rgba"))
        out[0] = self.new("ImageView", dev, image=key(p.image)).handle

    def vkDestroyBuffer(self, dev, handle, alloc):
        self.drop(handle)

    vkDestroyImage = vkDestroyImageView = vkDestroyBuffer
    vkDestroyPipeline = vkDestroyPipelineLayout = vkDestroyShaderModule = vkDestroyBuffer
    vkDestroyRenderPass = vkDestroyFramebuffer = vkDestroyCommandPool = vkDestroyBuffer
    vkDestroyFence = vkDestroyBuffer
    vkDestroySemaphore = vkDestroyBuffer

    def vkCreateShaderModule(self, dev, p, alloc, out):
        require(not alloc and not p.flags and 0 < p.codeSize <= 1024 * 1024)
        digest = hashlib.sha256(ffi.buffer(p.pCode, p.codeSize)).hexdigest()
        require(digest in self.shaders)
        out[0] = self.new("ShaderModule", dev, stage=self.shaders[digest], digest=digest).handle

    def vkCreatePipelineLayout(self, dev, p, alloc, out):
        require(not alloc and not p.flags and not p.pushConstantRangeCount
                and p.setLayoutCount <= MAX_BOUND_DESCRIPTOR_SETS)
        layouts = []
        for i in range(p.setLayoutCount):
            layout = self.objects.get(key(p.pSetLayouts[i]))
            require(layout and layout.kind == "DescriptorSetLayout" and layout.parent == key(dev))
            layouts.append(layout.bindings)
        out[0] = self.new("PipelineLayout", dev, set_layouts=tuple(layouts)).handle

    def vkCreateRenderPass(self, dev, p, alloc, out):
        require(not alloc and not p.flags and p.attachmentCount == 2 and p.subpassCount == 1 and not p.dependencyCount)
        for i, fmt in enumerate((RGBA, DEPTH)):
            a = p.pAttachments[i]
            finals = ((vk.VK_IMAGE_LAYOUT_GENERAL, vk.VK_IMAGE_LAYOUT_PRESENT_SRC_KHR)
                      if i == 0 else (vk.VK_IMAGE_LAYOUT_GENERAL,))
            require(a.format == fmt and a.samples == 1 and a.loadOp == vk.VK_ATTACHMENT_LOAD_OP_CLEAR
                    and a.storeOp == vk.VK_ATTACHMENT_STORE_OP_STORE and a.finalLayout in finals)
        s = p.pSubpasses[0]
        require(s.pipelineBindPoint == vk.VK_PIPELINE_BIND_POINT_GRAPHICS and not s.inputAttachmentCount
                and s.colorAttachmentCount == 1 and s.pColorAttachments[0].attachment == 0
                and s.pDepthStencilAttachment and s.pDepthStencilAttachment.attachment == 1
                and not s.pResolveAttachments and not s.preserveAttachmentCount)
        out[0] = self.new("RenderPass", dev,
                          color_final_layout=p.pAttachments[0].finalLayout).handle

    def vkCreateFramebuffer(self, dev, p, alloc, out):
        require(not alloc and not p.flags and p.attachmentCount == 2 and p.layers == 1)
        images = tuple(self.objects[key(p.pAttachments[i])].image for i in range(2))
        specs = [self.objects[i].spec for i in images]
        require([s.format for s in specs] == [RGBA, DEPTH] and
                all((s.width,s.height)==(p.width,p.height) for s in specs))
        out[0] = self.new("Framebuffer", dev, images=images, width=p.width, height=p.height,
                          render_pass=key(p.renderPass)).handle

    def vkCreateGraphicsPipelines(self, dev, cache, count, infos, alloc, out):
        for i in range(count):
            out[i] = ffi.NULL
        require(not alloc and not cache and count == 1)
        p = infos[0]
        layout = self.objects.get(key(p.layout))
        require(not p.flags and not p.subpass and not p.basePipelineHandle and p.stageCount == 2
                and not p.pTessellationState and not p.pDynamicState and layout
                and layout.kind == "PipelineLayout" and layout.parent == key(dev)
                and key(p.renderPass) in self.objects)
        for i in range(2):
            stage = p.pStages[i]
            require(not stage.flags and ffi.string(stage.pName) == b"main" and not stage.pSpecializationInfo
                    and stage.stage == self.objects[key(stage.module)].stage)
        require({p.pStages[i].stage for i in range(2)} == set(self.shaders.values()))
        vi, ia = p.pVertexInputState, p.pInputAssemblyState
        require(vi and ia and vi.vertexBindingDescriptionCount == 1 and vi.vertexAttributeDescriptionCount == 2
                and ia.topology == vk.VK_PRIMITIVE_TOPOLOGY_TRIANGLE_LIST and not ia.primitiveRestartEnable)
        binding = vi.pVertexBindingDescriptions[0]
        require(binding.binding == 0 and binding.stride == 24 and binding.inputRate == vk.VK_VERTEX_INPUT_RATE_VERTEX)
        attrs = {(a.location,a.binding,a.format,a.offset) for a in vi.pVertexAttributeDescriptions[0:2]}
        require(attrs == {(0,0,vk.VK_FORMAT_R32G32B32_SFLOAT,0),(1,0,vk.VK_FORMAT_R32G32B32_SFLOAT,12)})
        rs, ms, ds, bl = p.pRasterizationState, p.pMultisampleState, p.pDepthStencilState, p.pColorBlendState
        require(rs and ms and ds and bl and not rs.depthClampEnable and not rs.rasterizerDiscardEnable
                and rs.polygonMode == vk.VK_POLYGON_MODE_FILL and rs.cullMode == 0 and not rs.depthBiasEnable
                and ms.rasterizationSamples == 1 and not ms.sampleShadingEnable and not ms.alphaToCoverageEnable
                and not ms.alphaToOneEnable and (not ms.pSampleMask or ms.pSampleMask[0] & 1)
                and ds.depthTestEnable and ds.depthWriteEnable and ds.depthCompareOp == vk.VK_COMPARE_OP_LESS
                and not ds.stencilTestEnable and not ds.depthBoundsTestEnable and not bl.logicOpEnable
                and bl.attachmentCount == 1 and not bl.pAttachments[0].blendEnable
                and bl.pAttachments[0].colorWriteMask == 15)
        vs = p.pViewportState
        require(vs and vs.viewportCount == vs.scissorCount == 1)
        vp, sc = vs.pViewports[0], vs.pScissors[0]
        require(vp.x == vp.y == vp.minDepth == 0 and vp.maxDepth == 1 and
                sc.offset.x == sc.offset.y == 0 and vp.width == sc.extent.width and vp.height == sc.extent.height)
        # Both digest-bound shader lowerings use vertex attributes only. There
        # are no statically used descriptor sets to retain or validate at draw.
        out[0] = self.new("Pipeline", dev, extent=(int(vp.width),int(vp.height)),
                          render_pass=key(p.renderPass)).handle

    def vkCreateCommandPool(self, dev, p, alloc, out):
        require(not alloc and p.queueFamilyIndex == 0 and not p.flags & ~3)
        out[0] = self.new("CommandPool", dev, flags=p.flags).handle

    def vkAllocateCommandBuffers(self, dev, p, out):
        require(0 < p.commandBufferCount <= 64 and p.level == vk.VK_COMMAND_BUFFER_LEVEL_PRIMARY)
        pool = self.objects[key(p.commandPool)]
        require(pool.parent == key(dev))
        for i in range(p.commandBufferCount):
            out[i] = self.new("CommandBuffer", pool.handle, state="initial").handle

    def vkFreeCommandBuffers(self, dev, pool, count, buffers):
        for i in range(count):
            self.drop(buffers[i])

    def vkBeginCommandBuffer(self, handle, p):
        cmd = self.objects[key(handle)]
        require(cmd.state != "recording" and (cmd.state == "initial" or
                self.objects[cmd.parent].flags & vk.VK_COMMAND_POOL_CREATE_RESET_COMMAND_BUFFER_BIT))
        cmd.state, cmd.invalid, cmd.pass_open = "recording", False, False
        cmd.target = cmd.clear = cmd.pipe = cmd.binding = cmd.index_binding = None
        cmd.descriptor_binding = None
        cmd.draws = []

    def vkCmdBeginRenderPass(self, handle, p, contents):
        cmd, fb = self.objects[key(handle)], self.objects[key(p.framebuffer)]
        rect = p.renderArea
        require(cmd.state == "recording" and cmd.target is None and p.clearValueCount == 2
                and key(p.renderPass) == fb.render_pass and contents == vk.VK_SUBPASS_CONTENTS_INLINE
                and rect.offset.x == rect.offset.y == 0 and rect.extent.width == fb.width
                and rect.extent.height == fb.height)
        color = np.array(list(p.pClearValues[0].color.float32), dtype=np.float32)
        depth = float(p.pClearValues[1].depthStencil.depth)
        require(np.isfinite(color).all() and 0 <= depth <= 1)
        cmd.clear = (np.rint(np.clip(color, 0, 1) * 255).astype(np.uint8), depth)
        cmd.target, cmd.pass_open = key(p.framebuffer), True

    def vkCmdBindPipeline(self, handle, point, pipeline):
        cmd = self.objects[key(handle)]
        require(cmd.state == "recording" and point == vk.VK_PIPELINE_BIND_POINT_GRAPHICS)
        cmd.pipe = key(pipeline)

    def vkCmdBindVertexBuffers(self, handle, first, count, buffers, offsets):
        cmd = self.objects[key(handle)]
        require(cmd.state == "recording" and first == 0 and count == 1)
        buf = self.objects[key(buffers[0])]
        offset = int(offsets[0])
        require(buf.kind == "Buffer" and buf.parent == self.objects[cmd.parent].parent
                and buf.mem is not None and buf.usage & vk.VK_BUFFER_USAGE_VERTEX_BUFFER_BIT
                and 0 <= offset < buf.size and offset % 4 == 0)
        cmd.binding = key(buffers[0]), offset

    def vkCmdBindIndexBuffer(self, handle, buffer, offset, index_type):
        cmd = self.objects[key(handle)]
        buf = self.objects[key(buffer)]
        pool = self.objects[cmd.parent]
        stride = 2 if index_type == vk.VK_INDEX_TYPE_UINT16 else 4
        require(index_type in (vk.VK_INDEX_TYPE_UINT16, vk.VK_INDEX_TYPE_UINT32)
                and cmd.state == "recording" and not cmd.invalid
                and buf.kind == "Buffer" and buf.parent == pool.parent
                and buf.mem is not None and buf.usage & vk.VK_BUFFER_USAGE_INDEX_BUFFER_BIT
                and offset >= 0 and offset % stride == 0 and offset < buf.size)
        cmd.index_binding = (key(buffer), int(offset), int(index_type))

    def vkCmdDrawIndexed(self, handle, count, instances, first, vertex_offset, first_instance):
        cmd = self.objects[key(handle)]
        require(cmd.state == "recording" and cmd.pass_open and cmd.pipe and cmd.binding
                and cmd.index_binding and instances == 1 and not first_instance
                and 0 <= count <= 600000 and first >= 0 and len(cmd.draws) < 256)
        fb, pipe = self.objects[cmd.target], self.objects[cmd.pipe]
        require(pipe.extent == (fb.width, fb.height) and pipe.render_pass == fb.render_pass)
        vertex, vertex_at = cmd.binding
        index, index_at, index_type = cmd.index_binding
        size = 2 if index_type == vk.VK_INDEX_TYPE_UINT16 else 4
        require(self.objects[vertex].mem is not None
                and self.objects[vertex].usage & vk.VK_BUFFER_USAGE_VERTEX_BUFFER_BIT
                and self.objects[index].mem is not None
                and index_at + (first + count) * size <= self.objects[index].size)
        # The native dispatcher transports arguments as unsigned uintptr_t.
        # Recover Vulkan's signed int32_t base vertex before queue execution.
        signed_offset = ctypes.c_int32(int(vertex_offset)).value
        cmd.draws.append(("indexed", vertex, vertex_at, index, index_at,
                          int(index_type), int(first), int(count), signed_offset))

    def vkCmdDraw(self, handle, count, instances, first, first_instance):
        cmd = self.objects[key(handle)]
        require(cmd.state == "recording" and cmd.pass_open and cmd.pipe and cmd.binding and
                instances == 1 and not first_instance and len(cmd.draws) < 256)
        fb, pipe = self.objects[cmd.target], self.objects[cmd.pipe]
        require(pipe.extent == (fb.width, fb.height) and pipe.render_pass == fb.render_pass)
        buf, offset = cmd.binding
        require(count <= 600000 and offset + (first+count)*24 <= self.objects[buf].size)
        cmd.draws.append((buf, offset + first*24, count - count % 3))

    def vkCmdEndRenderPass(self, handle):
        cmd = self.objects[key(handle)]
        require(cmd.pass_open)
        cmd.pass_open = False

    def vkEndCommandBuffer(self, handle):
        cmd = self.objects[key(handle)]
        require(cmd.state == "recording" and not cmd.invalid and not cmd.pass_open)
        cmd.state = "executable"

    def vkCreateSemaphore(self, dev, p, alloc, out):
        require(not alloc and not p.flags and p.sType == vk.VK_STRUCTURE_TYPE_SEMAPHORE_CREATE_INFO
                and key(dev) in self.objects)
        out[0] = self.new("Semaphore", dev, signaled=False).handle

    def vkCreateFence(self, dev, p, alloc, out):
        require(not alloc and not p.flags & ~vk.VK_FENCE_CREATE_SIGNALED_BIT)
        out[0] = self.new("Fence", dev, signaled=bool(p.flags)).handle

    def vkWaitForFences(self, dev, count, fences, wait_all, timeout):
        objects = [self.objects[key(fences[i])] for i in range(count)]
        test = all if wait_all else any
        until = monotonic_ns() + timeout
        with self.fences:
            while not test(f.signaled for f in objects):
                remaining = until - monotonic_ns()
                if remaining <= 0:
                    return vk.VK_TIMEOUT
                self.fences.wait(min(remaining / 1e9, 3600))

    def vkCmdPipelineBarrier(self, handle, src, dst, flags, nc, memory, nb, buffers, ni, images):
        cmd = self.objects[key(handle)]
        # All rendering is synchronous into coherent host memory. This specific
        # dependency is fulfilled by the staged render commit before queue return.
        require(cmd.state == "recording" and not cmd.pass_open and not flags and nc == 1
                and not nb and not ni and dst == vk.VK_PIPELINE_STAGE_HOST_BIT
                and src == vk.VK_PIPELINE_STAGE_ALL_GRAPHICS_BIT
                and memory[0].dstAccessMask == vk.VK_ACCESS_HOST_READ_BIT
                and memory[0].srcAccessMask == (vk.VK_ACCESS_COLOR_ATTACHMENT_WRITE_BIT |
                                                 vk.VK_ACCESS_DEPTH_STENCIL_ATTACHMENT_WRITE_BIT))

    def vkGetFenceStatus(self, dev, f):
        return 0 if self.objects[key(f)].signaled else vk.VK_NOT_READY

    def vkResetFences(self, dev, count, fences):
        for i in range(count):
            self.objects[key(fences[i])].signaled = False

    def view(self, obj):
        mem = self.objects[obj.mem]
        return memoryview(mem.data)[obj.offset:obj.offset+obj.size]

    def execute(self, cmd):
        require(cmd.state == "executable" and not cmd.invalid)
        if cmd.target is None:
            return
        fb = self.objects[cmd.target]
        destinations = [self.view(self.objects[i]) for i in fb.images]
        frame = Framebuffer(fb.width, fb.height)
        frame.color_buffer[:] = cmd.clear[0]
        frame.depth_buffer.fill(cmd.clear[1])
        draws = []
        for draw in cmd.draws:
            if len(draw) == 3:
                buf, start, count = draw
                data = self.view(self.objects[buf])
                v = np.frombuffer(data, dtype=np.float32, count=count*6, offset=start).reshape(-1,6)
            else:
                _, vertex, vertex_at, index, index_at, index_type, first, count, vertex_offset = draw
                v = gather_indexed_vertices(
                    self.view(self.objects[vertex]), vertex_at,
                    self.view(self.objects[index]), index_at,
                    count, first, vertex_offset, index_type)
                count = len(v)
            count -= count % 3
            v = v[:count]
            pos = np.ones((count,4), np.float32)
            pos[:,:3] = v[:,:3]
            draws.append((pos, v[:,3:]))
        if draws:
            packet = record_clip_draws(draws, fb.width, fb.height)
            result = submit_native_draws(self.bridge, frame, packet, _icd_pipeline=self.pipeline_scope)
        destinations[0][:] = frame.color_buffer.tobytes()
        destinations[1][:] = frame.depth_buffer.tobytes()
        target_image = self.objects[fb.images[0]]
        if getattr(target_image, "swapchain", 0):
            require(target_image.acquired, vk.VK_ERROR_DEVICE_LOST)
            target_image.rendered = True
            target_image.depth_snapshot = frame.depth_buffer.tobytes()
            target_image.layout = self.objects[fb.render_pass].color_final_layout
        if draws and os.getenv("ARE_VK_RECEIPTS"):
            evidence = {"event":"vkQueueSubmit/graphics", "driver_sha256":self.binary,
                        "pipeline_sha256":self.pipeline_scope, "native_submission":result}
            try:
                with open(os.environ["ARE_VK_RECEIPTS"], "a", encoding="utf8") as f:
                    f.write(json.dumps(evidence, sort_keys=True) + "\n")
            except OSError:
                pass  # Optional diagnostics cannot retroactively fail the draw.

    def vkQueueSubmit(self, queue, count, batches, fence):
        q = self.objects[key(queue)]
        require(q.kind == "Queue")
        commands, waits, signals = [], [], []
        for i in range(count):
            batch = batches[i]
            for j in range(batch.waitSemaphoreCount):
                sem = self.objects[key(batch.pWaitSemaphores[j])]
                require(sem.kind == "Semaphore" and sem.parent == q.parent and sem.signaled
                        and batch.pWaitDstStageMask[j] in (
                            vk.VK_PIPELINE_STAGE_COLOR_ATTACHMENT_OUTPUT_BIT,
                            vk.VK_PIPELINE_STAGE_ALL_GRAPHICS_BIT))
                waits.append(sem)
            for j in range(batch.signalSemaphoreCount):
                sem = self.objects[key(batch.pSignalSemaphores[j])]
                require(sem.kind == "Semaphore" and sem.parent == q.parent and not sem.signaled)
                signals.append(sem)
            commands.extend(self.objects[key(h)] for h in batch.pCommandBuffers[0:batch.commandBufferCount])
        require(len({id(s) for s in waits}) == len(waits) and
                len({id(s) for s in signals}) == len(signals) and
                not any(a is b for a in waits for b in signals))
        sequence = ctypes.c_uint64()
        require(self.native_begin_submit(q.native_core, ctypes.byref(sequence)) == 0,
                vk.VK_ERROR_DEVICE_LOST)
        try:
            for c in commands:
                self.execute(c)
            with self.fences:
                for sem in waits:
                    sem.signaled = False
                for sem in signals:
                    sem.signaled = True
                if fence:
                    self.objects[key(fence)].signaled = True
                self.fences.notify_all()
        finally:
            require(self.native_end_submit(q.native_core, sequence.value) == 0,
                    vk.VK_ERROR_DEVICE_LOST)


def open_driver(path):
    driver = Driver(path)
    sources = (Path(__file__), Path(__file__).with_name("clip_draws.py"),
               Path(__file__).parents[1] / "graphics/geometry.py")
    digest = hashlib.sha256()
    for src in sources:
        digest.update(hashlib.sha256(src.read_bytes()).digest())
    for shader in sorted(driver.shaders):
        digest.update(bytes.fromhex(shader))
    driver.pipeline_scope = digest.hexdigest()
    return driver.dispatch
