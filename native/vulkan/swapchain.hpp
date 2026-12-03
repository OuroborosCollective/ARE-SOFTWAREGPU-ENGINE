// OuroborosCollective - ARE Vulkan swapchain component.
// Real two-image FIFO swapchain state machine over the predevice ResourceQueue:
// RGBA8 color + Float32 depth frames with atomic buffer/image lifetime and
// strict image-ownership transitions. Stale (resized/retired) swapchains and
// destroyed handles never report success. Present transport is the real XCB
// component; this component owns lifetime, ordering admission and evidence.
#pragma once
#include <cstdint>

extern "C" {

// Codes from are::vulkan core results (queue.hpp enum):
// 0 ok, 1 invalid argument, 2 unknown/destroyed handle, 3 ownership violation,
// 4 queue-order violation, 5 out of budget, 6 stale/out-of-date.

// Two images per swapchain (FIFO), extent must be a valid WSI extent.
int are_vk_swapchain_create(std::uint64_t device_core, std::uint32_t width,
                            std::uint32_t height, std::uint64_t* out_swap);
int are_vk_swapchain_destroy(std::uint64_t swap);

// Retire on resize / oldSwapchain handover: later acquire/store/presented
// report stale until the swapchain is destroyed.
int are_vk_swapchain_retire(std::uint64_t swap);
int are_vk_swapchain_stale(std::uint64_t swap);  // 1 when retired

// Image ownership: FREE -> (acquire) ACQUIRED -> (store) RENDERED ->
// (presented) FREE. Violations return code 3 and change nothing.
int are_vk_swapchain_acquire(std::uint64_t swap, std::uint32_t* out_index);
int are_vk_swapchain_store(std::uint64_t swap, std::uint32_t index,
                           const void* rgba, std::uint64_t rgba_bytes,
                           const void* depth, std::uint64_t depth_cells);
int are_vk_swapchain_rendered(std::uint64_t swap, std::uint32_t index);  // 1 = await present
int are_vk_swapchain_presented(std::uint64_t swap, std::uint32_t index);

// Exact ARE framebuffer of record for independent parity evidence.
int are_vk_swapchain_copy_frame(std::uint64_t swap, std::uint32_t index,
                                void* rgba_out, std::uint64_t rgba_bytes,
                                void* depth_out, std::uint64_t depth_cells);

int are_vk_swapchain_extent(std::uint64_t swap, std::uint32_t* width,
                            std::uint32_t* height);
int are_vk_swapchain_image_count(std::uint64_t swap);
std::uint64_t are_vk_swapchain_live_bytes(std::uint64_t swap);

}  // extern "C"
