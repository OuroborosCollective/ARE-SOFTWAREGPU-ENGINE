// OuroborosCollective - ARE Vulkan queue component implementation.
// One graphics queue per ARE device core. Ordered submit/present semantics and
// deterministic ARE C++17 frame rendering through the predevice ResourceQueue.
// All failures are explicit codes; nothing is invented on error.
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
using are::vulkan::predevice::DrawRecord;
using are::vulkan::predevice::ImageSnapshot;
using are::vulkan::predevice::RasterCounters;

constexpr std::uint64_t kMaxPixels = 4194304;

struct QueueCore {
    explicit QueueCore(std::uint64_t device) : device(device) {}
    std::uint64_t device;
    // Order machine: 0 = idle, 1 = submit open, 2 = present open.
    int open_op = 0;
    std::uint64_t open_seq = 0;
    std::uint64_t next_seq = 1;
    std::uint64_t submits = 0;
    std::uint64_t presents = 0;
};

std::mutex g_mutex;
std::uint64_t g_next_queue = 1;
std::unordered_map<std::uint64_t, std::unique_ptr<QueueCore>> g_queues;

QueueCore* find_locked(std::uint64_t queue) {
    auto it = g_queues.find(queue);
    return it == g_queues.end() ? nullptr : it->second.get();
}

}  // namespace

extern "C" int are_vk_queue_core_create(std::uint64_t device_core,
                                        std::uint64_t* out_queue) {
    if (!out_queue || !device_core) return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_queue = 0;
    if (!are_vk_device_core_arena(device_core)) return ARE_VK_CORE_UNKNOWN_HANDLE;
    std::lock_guard<std::mutex> guard(g_mutex);
    for (const auto& entry : g_queues)
        if (entry.second->device == device_core) return ARE_VK_CORE_QUEUE_ORDER;
    if (g_next_queue == 0) return ARE_VK_CORE_OUT_OF_BUDGET;
    try {
        *out_queue = g_next_queue++;
        g_queues.emplace(*out_queue, std::make_unique<QueueCore>(device_core));
        return ARE_VK_CORE_OK;
    } catch (...) {
        *out_queue = 0;
        return ARE_VK_CORE_OUT_OF_BUDGET;
    }
}

extern "C" int are_vk_queue_core_destroy(std::uint64_t queue) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_queues.find(queue);
    if (it == g_queues.end()) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (it->second->open_op) return ARE_VK_CORE_QUEUE_ORDER;  // never drop in flight
    g_queues.erase(it);
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_queue_begin_submit(std::uint64_t queue, std::uint64_t* out_seq) {
    if (!out_seq) return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_seq = 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->open_op) return ARE_VK_CORE_QUEUE_ORDER;
    core->open_op = 1;
    core->open_seq = core->next_seq++;
    *out_seq = core->open_seq;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_queue_end_submit(std::uint64_t queue, std::uint64_t seq) {
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->open_op != 1 || core->open_seq != seq) return ARE_VK_CORE_QUEUE_ORDER;
    core->open_op = 0;
    core->submits++;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_queue_begin_present(std::uint64_t queue, std::uint64_t* out_seq) {
    if (!out_seq) return ARE_VK_CORE_INVALID_ARGUMENT;
    *out_seq = 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->open_op) return ARE_VK_CORE_QUEUE_ORDER;
    core->open_op = 2;
    core->open_seq = core->next_seq++;
    *out_seq = core->open_seq;
    return ARE_VK_CORE_OK;
}

extern "C" int are_vk_queue_end_present(std::uint64_t queue, std::uint64_t seq) {
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (core->open_op != 2 || core->open_seq != seq) return ARE_VK_CORE_QUEUE_ORDER;
    core->open_op = 0;
    core->presents++;
    return ARE_VK_CORE_OK;
}

extern "C" std::uint64_t are_vk_queue_submit_count(std::uint64_t queue) {
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    return core ? core->submits : 0;
}

extern "C" std::uint64_t are_vk_queue_present_count(std::uint64_t queue) {
    std::lock_guard<std::mutex> guard(g_mutex);
    QueueCore* core = find_locked(queue);
    return core ? core->presents : 0;
}

extern "C" int are_vk_queue_render_packed(std::uint64_t queue,
                                          std::uint32_t width, std::uint32_t height,
                                          const void* packed_triangles,
                                          std::uint64_t triangle_count,
                                          void* rgba_out, std::uint64_t rgba_bytes,
                                          void* depth_out, std::uint64_t depth_cells,
                                          std::uint64_t* out_candidate,
                                          std::uint64_t* out_covered,
                                          std::uint64_t* out_shaded) {
    if (!packed_triangles || !triangle_count || !rgba_out || !depth_out ||
        !out_candidate || !out_covered || !out_shaded ||
        !width || !height || width > 4096 || height > 4096 ||
        std::uint64_t(width) * height > kMaxPixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    const std::uint64_t pixels = std::uint64_t(width) * height;
    if (rgba_bytes != pixels * 4 || depth_cells != pixels)
        return ARE_VK_CORE_INVALID_ARGUMENT;
    std::uint64_t device = 0;
    {
        std::lock_guard<std::mutex> guard(g_mutex);
        QueueCore* core = find_locked(queue);
        if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
        device = core->device;
    }
    auto* arena = static_cast<ResourceQueue*>(are_vk_device_core_arena(device));
    if (!arena) return ARE_VK_CORE_UNKNOWN_HANDLE;

    ResourceHandle buffer = 0, image = 0;
    const std::size_t bytes = std::size_t(triangle_count) * 23 * sizeof(double);
    ResourceStatus status = arena->create_buffer(bytes, &buffer);
    if (status != ResourceStatus::ok)
        return status == ResourceStatus::out_of_budget ? ARE_VK_CORE_OUT_OF_BUDGET
                                                       : ARE_VK_CORE_INVALID_ARGUMENT;
    status = arena->create_image(width, height, &image);
    if (status != ResourceStatus::ok) {
        arena->destroy_buffer(buffer);
        return status == ResourceStatus::out_of_budget ? ARE_VK_CORE_OUT_OF_BUDGET
                                                       : ARE_VK_CORE_INVALID_ARGUMENT;
    }
    status = arena->write_buffer(buffer, 0, packed_triangles, bytes);
    if (status == ResourceStatus::ok) {
        const std::vector<DrawRecord> records{{buffer, 0, triangle_count}};
        RasterCounters counters{};
        status = arena->submit(image, records, &counters);
        if (status == ResourceStatus::ok) {
            ImageSnapshot snapshot;
            status = arena->snapshot(image, &snapshot);
            if (status == ResourceStatus::ok) {
                std::memcpy(rgba_out, snapshot.rgba.data(), snapshot.rgba.size());
                std::memcpy(depth_out, snapshot.depth.data(),
                            snapshot.depth.size() * sizeof(float));
                *out_candidate = counters.candidate_samples;
                *out_covered = counters.covered_samples;
                *out_shaded = counters.shaded_samples;
            }
        }
    }
    // Atomic lifetime: every helper resource is released on success AND failure.
    arena->destroy_image(image);
    arena->destroy_buffer(buffer);
    switch (status) {
        case ResourceStatus::ok: return ARE_VK_CORE_OK;
        case ResourceStatus::native_rejected: return ARE_VK_CORE_NATIVE_REJECTED;
        case ResourceStatus::out_of_budget: return ARE_VK_CORE_OUT_OF_BUDGET;
        case ResourceStatus::invalid_handle:
        case ResourceStatus::invalid_descriptor: return ARE_VK_CORE_UNKNOWN_HANDLE;
        default: return ARE_VK_CORE_INVALID_ARGUMENT;
    }
}
