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

}  // namespace

extern "C" int are_vk_swapchain_create(std::uint64_t device_core,
                                       std::uint32_t width, std::uint32_t height,
                                       std::uint64_t* out_swap) {
    if (!out_swap || !width || !height || width > 4096 || height > 4096 ||
        std::uint64_t(width) * height > kMaxPixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_swap = 0;
    auto* arena = static_cast<ResourceQueue*>(are_vk_device_core_arena(device_core));
    if (!arena) return ARE_VK_CORE_UNKNOWN_HANDLE;
    std::lock_guard<std::mutex> guard(g_mutex);
    if (g_next_swap == 0) return ARE_VK_CORE_OUT_OF_BUDGET;
    try {
        auto core = std::make_unique<SwapchainCore>();
        core->device = device_core;
        core->width = width;
        core->height = height;
        for (auto& slot : core->slots) {
            const auto status = arena->create_image(width, height, &slot.image);
            if (status != ResourceStatus::ok) {
                for (auto& done : core->slots)
                    if (done.image) arena->destroy_image(done.image);
                return status == ResourceStatus::out_of_budget
                           ? ARE_VK_CORE_OUT_OF_BUDGET
                           : ARE_VK_CORE_INVALID_ARGUMENT;
            }
        }
        const std::uint64_t bytes =
            std::uint64_t(width) * height * (4 + sizeof(float)) * kImages;
        if (are_vk_device_core_account(device_core, std::int64_t(bytes),
                                       std::int64_t(kImages)) != 0) {
            for (auto& slot : core->slots) arena->destroy_image(slot.image);
            return ARE_VK_CORE_OUT_OF_BUDGET;
        }
        *out_swap = g_next_swap++;
        g_swaps.emplace(*out_swap, std::move(core));
        return ARE_VK_CORE_OK;
    } catch (...) {
        *out_swap = 0;
        return ARE_VK_CORE_OUT_OF_BUDGET;
    }
}

extern "C" int are_vk_swapchain_destroy(std::uint64_t swap) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_swaps.find(swap);
    if (it == g_swaps.end()) return ARE_VK_CORE_UNKNOWN_HANDLE;
    SwapchainCore& core = *it->second;
    auto* arena = static_cast<ResourceQueue*>(
        are_vk_device_core_arena(core.device));
    const std::uint64_t bytes =
        std::uint64_t(core.width) * core.height * (4 + sizeof(float)) * kImages;
    if (arena) {
        for (auto& slot : core.slots)
            if (slot.image) arena->destroy_image(slot.image);
    }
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
    auto* arena = static_cast<ResourceQueue*>(
        are_vk_device_core_arena(core->device));
    if (!arena) return ARE_VK_CORE_UNKNOWN_HANDLE;
    ImageSnapshot snapshot;
    if (arena->snapshot(slot.image, &snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
    if (snapshot.rgba.size() != rgba_bytes || snapshot.depth.size() != depth_cells)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    std::memcpy(snapshot.rgba.data(), rgba, rgba_bytes);
    std::memcpy(snapshot.depth.data(), depth, depth_cells * sizeof(float));
    // Atomic staged write through the ResourceQueue image lifetime.
    if (arena->write_image(slot.image, snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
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
    auto* arena = static_cast<ResourceQueue*>(
        are_vk_device_core_arena(core->device));
    if (!arena) return ARE_VK_CORE_UNKNOWN_HANDLE;
    ImageSnapshot snapshot;
    if (arena->snapshot(core->slots[index].image, &snapshot) != ResourceStatus::ok)
        return ARE_VK_CORE_OUT_OF_BUDGET;
    std::memcpy(rgba_out, snapshot.rgba.data(), rgba_bytes);
    std::memcpy(depth_out, snapshot.depth.data(), depth_cells * sizeof(float));
    return ARE_VK_CORE_OK;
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
