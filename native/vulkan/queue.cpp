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
// Same per-draw bound the ResourceQueue enforces; rejected here BEFORE any
// size arithmetic so triangle_count * stride can never wrap.
constexpr std::uint64_t kMaxTriangles = 200000;
constexpr std::size_t kStrideBytes = 23 * sizeof(double);

int core_status(ResourceStatus status) {
    switch (status) {
        case ResourceStatus::ok: return ARE_VK_CORE_OK;
        case ResourceStatus::native_rejected: return ARE_VK_CORE_NATIVE_REJECTED;
        case ResourceStatus::out_of_budget: return ARE_VK_CORE_OUT_OF_BUDGET;
        case ResourceStatus::invalid_handle:
        case ResourceStatus::invalid_descriptor: return ARE_VK_CORE_UNKNOWN_HANDLE;
        default: return ARE_VK_CORE_INVALID_ARGUMENT;
    }
}

// RAII: helper arena resources are released on every exit path, including
// exceptions thrown while the frame is rendered.
struct ArenaBuffer {
    ResourceQueue& arena;
    ResourceHandle handle = 0;
    explicit ArenaBuffer(ResourceQueue& arena) : arena(arena) {}
    ArenaBuffer(const ArenaBuffer&) = delete;
    ArenaBuffer& operator=(const ArenaBuffer&) = delete;
    ~ArenaBuffer() { if (handle) arena.destroy_buffer(handle); }
};
struct ArenaImage {
    ResourceQueue& arena;
    ResourceHandle handle = 0;
    explicit ArenaImage(ResourceQueue& arena) : arena(arena) {}
    ArenaImage(const ArenaImage&) = delete;
    ArenaImage& operator=(const ArenaImage&) = delete;
    ~ArenaImage() { if (handle) arena.destroy_image(handle); }
};

struct RenderRequest {
    std::uint32_t width, height;
    const void* packed;
    std::uint64_t triangles;
    void* rgba_out;
    void* depth_out;
    std::uint64_t* candidate;
    std::uint64_t* covered;
    std::uint64_t* shaded;
};

// Runs under the device arena mutex (are_vk_device_core_with_arena).
int render_in_arena(void* opaque_arena, void* context) {
    auto& arena = *static_cast<ResourceQueue*>(opaque_arena);
    const auto& request = *static_cast<const RenderRequest*>(context);
    const std::size_t bytes = std::size_t(request.triangles) * kStrideBytes;
    ArenaBuffer buffer(arena);
    ArenaImage image(arena);
    ResourceStatus status = arena.create_buffer(bytes, &buffer.handle);
    if (status != ResourceStatus::ok)
        return status == ResourceStatus::out_of_budget ? ARE_VK_CORE_OUT_OF_BUDGET
                                                       : ARE_VK_CORE_INVALID_ARGUMENT;
    status = arena.create_image(request.width, request.height, &image.handle);
    if (status != ResourceStatus::ok)
        return status == ResourceStatus::out_of_budget ? ARE_VK_CORE_OUT_OF_BUDGET
                                                       : ARE_VK_CORE_INVALID_ARGUMENT;
    status = arena.write_buffer(buffer.handle, 0, request.packed, bytes);
    if (status != ResourceStatus::ok) return core_status(status);
    const std::vector<DrawRecord> records{
        {buffer.handle, 0, std::size_t(request.triangles)}};
    RasterCounters counters{};
    status = arena.submit(image.handle, records, &counters);
    if (status != ResourceStatus::ok) return core_status(status);
    ImageSnapshot snapshot;
    status = arena.snapshot(image.handle, &snapshot);
    if (status != ResourceStatus::ok) return core_status(status);
    // Outputs are written only after every fallible step succeeded.
    std::memcpy(request.rgba_out, snapshot.rgba.data(), snapshot.rgba.size());
    std::memcpy(request.depth_out, snapshot.depth.data(),
                snapshot.depth.size() * sizeof(float));
    *request.candidate = counters.candidate_samples;
    *request.covered = counters.covered_samples;
    *request.shaded = counters.shaded_samples;
    return ARE_VK_CORE_OK;
}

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
    std::lock_guard<std::mutex> guard(g_mutex);
    for (const auto& entry : g_queues)
        if (entry.second->device == device_core) return ARE_VK_CORE_QUEUE_ORDER;
    if (g_next_queue == 0) return ARE_VK_CORE_OUT_OF_BUDGET;
    // The queue is a live child object of its device: the device core cannot
    // be destroyed until this queue is destroyed. Also proves the device exists.
    if (are_vk_device_core_account(device_core, 0, 1) != 0)
        return ARE_VK_CORE_UNKNOWN_HANDLE;
    try {
        const std::uint64_t handle = g_next_queue;
        g_queues.emplace(handle, std::make_unique<QueueCore>(device_core));
        ++g_next_queue;
        *out_queue = handle;
        return ARE_VK_CORE_OK;
    } catch (...) {
        are_vk_device_core_account(device_core, 0, -1);
        return ARE_VK_CORE_OUT_OF_BUDGET;
    }
}

extern "C" int are_vk_queue_core_destroy(std::uint64_t queue) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_queues.find(queue);
    if (it == g_queues.end()) return ARE_VK_CORE_UNKNOWN_HANDLE;
    if (it->second->open_op) return ARE_VK_CORE_QUEUE_ORDER;  // never drop in flight
    are_vk_device_core_account(it->second->device, 0, -1);  // release the device child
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
    // Reject oversized draws before any size arithmetic or allocation.
    if (triangle_count > kMaxTriangles) return ARE_VK_CORE_OUT_OF_BUDGET;
    std::uint64_t device = 0;
    {
        std::lock_guard<std::mutex> guard(g_mutex);
        QueueCore* core = find_locked(queue);
        if (!core) return ARE_VK_CORE_UNKNOWN_HANDLE;
        device = core->device;
    }
    RenderRequest request{width, height, packed_triangles, triangle_count,
                          rgba_out, depth_out, out_candidate, out_covered,
                          out_shaded};
    int result = ARE_VK_CORE_UNKNOWN_HANDLE;
    switch (are_vk_device_core_with_arena(device, &render_in_arena, &request,
                                          &result)) {
        case ARE_VK_ARENA_OK: return result;
        // Allocation failure while rendering: helpers already released by RAII.
        case ARE_VK_ARENA_EXCEPTION: return ARE_VK_CORE_OUT_OF_BUDGET;
        default: return ARE_VK_CORE_UNKNOWN_HANDLE;
    }
}
