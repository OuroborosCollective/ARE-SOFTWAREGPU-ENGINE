// OuroborosCollective - ARE Vulkan queue component.
// Ordered graphics-queue semantics and ARE C++17 frame rendering on top of the
// proven predevice ResourceQueue (RGBA8 + Float32 depth, atomic staged commit).
// Queue-order violations and foreign/unknown handles fail closed with explicit
// codes. No wall-clock, randomness or fabricated GPU state.
#pragma once
#include <cstdint>

extern "C" {

// Result codes shared by the ARE WSI core components.
enum AreVkCoreResult : int {
    ARE_VK_CORE_OK = 0,
    ARE_VK_CORE_INVALID_ARGUMENT = 1,
    ARE_VK_CORE_UNKNOWN_HANDLE = 2,   // unknown or destroyed handle
    ARE_VK_CORE_OWNERSHIP = 3,        // invalid image ownership transition
    ARE_VK_CORE_QUEUE_ORDER = 4,      // queue-order violation
    ARE_VK_CORE_OUT_OF_BUDGET = 5,
    ARE_VK_CORE_STALE = 6,            // retired/surface out of date
    ARE_VK_CORE_NATIVE_REJECTED = 7,  // underlying ARE raster rejected input
};

// Create a queue core bound to a device core. One graphics queue per device.
int are_vk_queue_core_create(std::uint64_t device_core, std::uint64_t* out_queue);
int are_vk_queue_core_destroy(std::uint64_t queue);

// Submission order machine: at most one submit or present in flight per queue.
// begin_* fails with ARE_VK_CORE_QUEUE_ORDER while another operation is open.
int are_vk_queue_begin_submit(std::uint64_t queue, std::uint64_t* out_seq);
int are_vk_queue_end_submit(std::uint64_t queue, std::uint64_t seq);
int are_vk_queue_begin_present(std::uint64_t queue, std::uint64_t* out_seq);
int are_vk_queue_end_present(std::uint64_t queue, std::uint64_t seq);

// Monotonic sequence evidence for receipts.
std::uint64_t are_vk_queue_submit_count(std::uint64_t queue);
std::uint64_t are_vk_queue_present_count(std::uint64_t queue);

// Render packed 23-double ARE triangles into a fresh RGBA8/Float32 frame via
// the device ResourceQueue (atomic commit, then exact snapshot). Deterministic:
// identical inputs replay byte-identical RGBA and depth. Counters are the real
// candidate/covered/shaded sample counts from the native ARE C++17 raster.
int are_vk_queue_render_packed(std::uint64_t queue,
                               std::uint32_t width, std::uint32_t height,
                               const void* packed_triangles,
                               std::uint64_t triangle_count,
                               void* rgba_out, std::uint64_t rgba_bytes,
                               void* depth_out, std::uint64_t depth_cells,
                               std::uint64_t* out_candidate,
                               std::uint64_t* out_covered,
                               std::uint64_t* out_shaded);

}  // extern "C"
