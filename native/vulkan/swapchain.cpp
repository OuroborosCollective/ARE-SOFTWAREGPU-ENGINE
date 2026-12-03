// OuroborosCollective - ARE Vulkan swapchain component implementation.
// Ownership truth lives here: the ICD driver layer mirrors, never decides.
#include "swapchain.hpp"
#include "queue.hpp"
#include "device.hpp"
#include "resource_queue.hpp"

#include <cstdint>
#include <cstring>
#include <memory>
#include <mutex>
#include <unordered_map>
#include <vector>

namespace {

using are::vulkan::predevice::ResourceQueue;
using are::vulkan::predevice::ResourceStatus;
using are::vulkan::predevice::ResourceHandle;
using are::vulkan::predevice::ImageSnapshot;

constexpr std::uint64_t kMaxPixels = 4194304;
constexpr std::uint32_t kImages = 2;

enum SlotState : int { SLOT_FREE = 0, SLOT_ACQUIRED = 1, SLOT_RENDERED = 2 };

struct Slot {
    ResourceHandle image = 0;
    int state = SLOT_FREE;
    std::uint64_t acquire_seq = 0;
};

struct SwapchainCore {
    std::uint64_t device = 0;
    std::uint32_t width = 0, height = 0;
    bool stale = false;
    std::uint64_t next_seq = 1;
    Slot slots[kImages]{};
};

std::mutex g_mutex;
std::uint64_t g_next_swap = 1;
std::unordered_map<std::uint64_t, std::unique_ptr<SwapchainCore>> g_swaps;

SwapchainCore* find_locked(std::uint64_t swap) {
    auto it = g_swaps.find(swap);
    return it == g_swaps.end() ? nullptr : it->second.get();
}

// Every arena access below runs through are_vk_device_core_with_arena, i.e.
// under the per-device arena mutex shared with the queue component.
struct ImagesRequest {
    std::uint32_t width, height;
    ResourceHandle images[kImages];
};

int create_images_in_arena(void* opaque_arena, void* context) {
    auto& arena = *static_cast<ResourceQueue*>(opaque_arena);
    auto& request = *static_cast<ImagesRequest*>(context);
    for (auto& image : request.images) {
        const auto status = arena.create_image(request.width, request.height, &image);
        if (status != ResourceStatus::ok) {
            for (auto& done : request.images) {
                if (done) arena.destroy_image(done);
                done = 0;
            }
            return status == ResourceStatus::out_of_budget
                       ? ARE_VK_CORE_OUT_OF_BUDGET : ARE_VK_CORE_INVALID_ARGUMENT;
        }
    }
    return ARE_VK_CORE_OK;
}

int destroy_images_in_arena(void* opaque_arena, void* context) {
    auto& arena = *static_cast<ResourceQueue*>(opaque_arena);
    auto& request = *static_cast<ImagesRequest*>(context);
    for (auto& image : request.images) {
        if (image) arena.destroy_image(image);
        image = 0;
    }
    return ARE_VK_CORE_OK;
}

struct FrameRequest {
    ResourceHandle image;
    const void* rgba_in;
    const void* depth_in;
    void* rgba_out;
    void* depth_out;
    std::uint64_t rgba_bytes, depth_cells;
};

int store_frame_in_arena(void* opaque_arena, void* context) {
    auto& arena = *static_cast<ResourceQueue*>(opaque_arena);
    const auto& request = *static_cast<const FrameRequest*>(context);
    ImageSnapshot snapshot;
    if (arena.snapshot(request.image, &snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
    if (snapshot.rgba.size() != request.rgba_bytes ||
        snapshot.depth.size() != request.depth_cells)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    std::memcpy(snapshot.rgba.data(), request.rgba_in, request.rgba_bytes);
    std::memcpy(snapshot.depth.data(), request.depth_in,
                request.depth_cells * sizeof(float));
    // Atomic staged write through the ResourceQueue image lifetime.
    if (arena.write_image(request.image, snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
    return ARE_VK_CORE_OK;
}

int copy_frame_in_arena(void* opaque_arena, void* context) {
    auto& arena = *static_cast<ResourceQueue*>(opaque_arena);
    const auto& request = *static_cast<const FrameRequest*>(context);
    ImageSnapshot snapshot;
    if (arena.snapshot(request.image, &snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
    if (snapshot.rgba.size() != request.rgba_bytes ||
        snapshot.depth.size() != request.depth_cells)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    std::memcpy(request.rgba_out, snapshot.rgba.data(), request.rgba_bytes);
    std::memcpy(request.depth_out, snapshot.depth.data(),
                request.depth_cells * sizeof(float));
    return ARE_VK_CORE_OK;
}

// Maps a scoped arena call to a core result; an allocation failure inside the
// callback (ARE_VK_ARENA_EXCEPTION) is a budget failure, never an exception.
int in_arena(std::uint64_t device, AreVkArenaFn fn, void* context) {
    int result = ARE_VK_CORE_UNKNOWN_HANDLE;
    switch (are_vk_device_core_with_arena(device, fn, context, &result)) {
        case ARE_VK_ARENA_OK: return result;
        case ARE_VK_ARENA_EXCEPTION: return ARE_VK_CORE_OUT_OF_BUDGET;
        default: return ARE_VK_CORE_UNKNOWN_HANDLE;
    }
}

}  // namespace

extern "C" int are_vk_swapchain_create(std::uint64_t device_core,
                                       std::uint32_t width, std::uint32_t height,
                                       std::uint64_t* out_swap) {
    if (!out_swap || !width || !height || width > 4096 || height > 4096 ||
        std::uint64_t(width) * height > kMaxPixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_swap = 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    if (g_next_swap == 0) return ARE_VK_CORE_OUT_OF_BUDGET;
    const std::uint64_t bytes =
        std::uint64_t(width) * height * (4 + sizeof(float)) * kImages;
    // Reserve the device accounting FIRST: it proves the device exists and
    // pins it (a device with live objects cannot be destroyed) for the rest
    // of this call. Every later failure rolls the reservation back.
    if (are_vk_device_core_account(device_core, std::int64_t(bytes),
                                   std::int64_t(kImages)) != 0)
        return ARE_VK_CORE_UNKNOWN_HANDLE;
    ImagesRequest request{width, height, {}};
    int status = in_arena(device_core, &create_images_in_arena, &request);
    if (status == ARE_VK_CORE_OK) {
        try {
            auto core = std::make_unique<SwapchainCore>();
            core->device = device_core;
            core->width = width;
            core->height = height;
            for (std::uint32_t i = 0; i < kImages; ++i)
                core->slots[i].image = request.images[i];
            const std::uint64_t handle = g_next_swap;
            g_swaps.emplace(handle, std::move(core));
            ++g_next_swap;
            *out_swap = handle;
            return ARE_VK_CORE_OK;
        } catch (...) {
            // Registration failed after the images exist: release them again.
            in_arena(device_core, &destroy_images_in_arena, &request);
            status = ARE_VK_CORE_OUT_OF_BUDGET;
        }
    }
    are_vk_device_core_account(device_core, -std::int64_t(bytes),
                               -std::int64_t(kImages));
    return status;
}

extern "C" int are_vk_swapchain_destroy(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_swaps.find(swap);
    if (it == g_swaps.end()) return ARE_VK_CORE_UNKNOWN_HANDLE;
    SwapchainCore& core = *it->second;
    const std::uint64_t bytes =
        std::uint64_t(core.width) * core.height * (4 + sizeof(float)) * kImages;
    ImagesRequest request{core.width, core.height, {}};
    for (std::uint32_t i = 0; i < kImages; ++i)
        request.images[i] = core.slots[i].image;
    in_arena(core.device, &destroy_images_in_arena, &request);
    are_vk_device_core_account(core.device, -std::int64_t(bytes),
                              -std::int64_t(kImages));
    g_swaps.erase(it);
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_swapchain_retire(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    core->stale = true;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_swapchain_stale(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    return core && core->stale ? 1 : 0;
}

extern "C" int are_vk_swapchain_acquire(std::uint64_t swap, std::uint32_t* out_index) {
    if (!out_index) return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_index = 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->stale) return ARE_VK_CORE_STALE;
    for (std::uint32_t i = 0; i < kImages; ++i) {
        if (core->slots[i].state == SLOT_FREE) {
            core->slots[i].state = SLOT_ACQUIRED;
            core->slots[i].acquire_seq = core->next_seq++;
            *out_index = i;
            return ARE_VK_CORE_OK;
        }
    }
    return ARE_VK_CORE_OWNERSHIP;  // all images held: caller applies timeout policy
}

extern "C" int are_vk_swapchain_store(std::uint64_t swap, std::uint32_t index,
                                      const void* rgba, std::uint64_t rgba_bytes,
                                      const void* depth, std::uint64_t depth_cells) {
    if (!rgba || !depth) return ARE_VK_CORE_INVALID_ARGUMENT;
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->stale) return ARE_VK_CORE_STALE;
    if (index >= kImages) return ARE_VK_CORE_INVALID_ARGUMENT;
    Slot& slot = core->slots[index];
    if (slot.state != SLOT_ACQUIRED) return ARE_VK_CORE_OWNERSHIP;
    const std::uint64_t pixels = std::uint64_t(core->width) * core->height;
    if (rgba_bytes != pixels * 4 || depth_cells != pixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    FrameRequest request{slot.image, rgba, depth, nullptr, nullptr,
                         rgba_bytes, depth_cells};
    const int status = in_arena(core->device, &store_frame_in_arena, &request);
    if (status != ARE_VK_CORE_OK) return status;
    slot.state = SLOT_RENDERED;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_swapchain_rendered(std::uint64_t swap, std::uint32_t index) {
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (index >= kImages) return ARE_VK_CORE_INVALID_ARGUMENT;
    return core->slots[index].state == SLOT_RENDERED ? 1 : 0;
}

extern "C" int are_vk_swapchain_presented(std::uint64_t swap, std::uint32_t index) {
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->stale) return ARE_VK_CORE_STALE;
    if (index >= kImages) return ARE_VK_CORE_INVALID_ARGUMENT;
    Slot& slot = core->slots[index];
    if (slot.state != SLOT_RENDERED) return ARE_VK_CORE_OWNERSHIP;
    slot.state = SLOT_FREE;
    slot.acquire_seq = 0;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_swapchain_copy_frame(std::uint64_t swap, std::uint32_t index,
                                           void* rgba_out, std::uint64_t rgba_bytes,
                                           void* depth_out,
                                           std::uint64_t depth_cells) {
    if (!rgba_out || !depth_out) return ARE_VK_CORE_INVALID_ARGUMENT;
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (index >= kImages) return ARE_VK_CORE_INVALID_ARGUMENT;
    const std::uint64_t pixels = std::uint64_t(core->width) * core->height;
    if (rgba_bytes != pixels * 4 || depth_cells != pixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    FrameRequest request{core->slots[index].image, nullptr, nullptr,
                         rgba_out, depth_out, rgba_bytes, depth_cells};
    return in_arena(core->device, &copy_frame_in_arena, &request);
}

extern "C" int are_vk_swapchain_extent(std::uint64_t swap, std::uint32_t* width,
                                       std::uint32_t* height) {
    if (!width || !height) return ARE_VK_CORE_INVALID_ARGUMENT;
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    *width = core->width;
    *height = core->height;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_swapchain_image_count(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    return find_locked(swap) ? std::int32_t(kImages) : 0;
}

extern "C" std::uint64_t are_vk_swapchain_live_bytes(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    SwapchainCore* core = find_locked(swap);
    if (!core) return 0;
    return std::uint64_t(core->width) * core->height * (4 + sizeof(float)) * kImages;
}
