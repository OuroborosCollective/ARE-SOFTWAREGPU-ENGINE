// REAL C++17 tests for the ARE Vulkan device/queue/swapchain/XCB components.
// No mock renderer: all frames come from the native ARE raster through the
// predevice ResourceQueue. Deterministic replays, ownership and queue-order
// negatives, leak accounting and budget checks are proven here.
#include "device.hpp"
#include "queue.hpp"
#include "swapchain.hpp"
#include "wsi_xcb.hpp"
#include "resource_queue.hpp"
#include "../raster/driver_adapter.hpp"

#include <array>
#include <cstdlib>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <fstream>
#include <limits>
#include <string>
#include <vector>

extern "C" int are_driver_draw_v1(const are::driver::DrawV1*, std::size_t);

#define CHECK(expr) do { if (!(expr)) { std::fprintf(stderr, \
    "ARE_WSI_CORE_ASSERT:%d:%s\n", __LINE__, #expr); return 1; } } while(false)

namespace {

// Strict positive-area screen triangle fully contained in a 16x16 frame.
std::array<double, 23> triangle() {
    return {{2,2,0.5, 2,14,0.5, 14,2,0.5, 1,1,1, 1.0/144.0,
             1,0,0, 1,0,0, 1,0,0, 0}};
}

// Same shape as PFN_vkVoidFunction, the type the ICD lookups really return.
using VoidFn = void (*)();
void dummy_entry() {}
void dummy_entry2() {}

VoidFn lookup_full(const char* name) {
    // Every ARE WSI entry resolves to executable code in this image.
    (void)name;
    return &dummy_entry;
}
VoidFn lookup_missing_swapchain(const char* name) {
    if (!std::strcmp(name, "vkQueuePresentKHR")) return nullptr;
    return &dummy_entry2;
}
VoidFn lookup_empty(const char*) { return nullptr; }

bool write_frame(const std::string& path, const void* data, std::size_t bytes) {
    std::ofstream file(path, std::ios::binary);
    file.write(static_cast<const char*>(data), static_cast<std::streamsize>(bytes));
    return bool(file);
}

}  // namespace

int main(int argc, char** argv) {
    if (argc != 2) return 99;
    const std::string out = argv[1];

    // ---- Extension admission: only actually executable entries are announced.
    are_vk_device_bind_entries(reinterpret_cast<void*>(&lookup_full),
                               reinterpret_cast<void*>(&lookup_full));
    CHECK(are_vk_device_extension_known("VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(are_vk_device_extension_known("VK_KHR_xcb_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(are_vk_device_extension_known("VK_KHR_swapchain", ARE_VK_ENTRIES_DEVICE));
    CHECK(!are_vk_device_extension_known("VK_KHR_wayland_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(are_vk_device_extension_admitted("VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(are_vk_device_extension_admitted("VK_KHR_xcb_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(are_vk_device_extension_admitted("VK_KHR_swapchain", ARE_VK_ENTRIES_DEVICE));
    CHECK(!are_vk_device_extension_admitted("VK_KHR_swapchain", ARE_VK_ENTRIES_INSTANCE));
    CHECK(!are_vk_device_extension_admitted("VK_KHR_wayland_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(!are_vk_device_extension_admitted(nullptr, ARE_VK_ENTRIES_DEVICE));
    are_vk_device_bind_entries(reinterpret_cast<void*>(&lookup_missing_swapchain),
                               reinterpret_cast<void*>(&lookup_missing_swapchain));
    // A missing vkQueuePresentKHR entry must un-advertise VK_KHR_swapchain.
    CHECK(!are_vk_device_extension_admitted("VK_KHR_swapchain", ARE_VK_ENTRIES_DEVICE));
    CHECK(are_vk_device_extension_admitted("VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE));
    are_vk_device_bind_entries(reinterpret_cast<void*>(&lookup_empty),
                               reinterpret_cast<void*>(&lookup_empty));
    CHECK(!are_vk_device_extension_admitted("VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE));
    CHECK(!are_vk_device_extension_admitted("VK_KHR_xcb_surface", ARE_VK_ENTRIES_INSTANCE));
    are_vk_device_bind_entries(reinterpret_cast<void*>(&lookup_full),
                               reinterpret_cast<void*>(&lookup_full));

    // ---- Device core: bounded arena with leak-checked accounting.
    std::uint64_t device = 0;
    CHECK(are_vk_device_core_create(64ull * 1024 * 1024, &device) == 0);
    CHECK(are_vk_device_core_budget_bytes(device) == 64ull * 1024 * 1024);
    CHECK(are_vk_device_core_live_bytes(device) == 0);
    CHECK(are_vk_device_core_live_objects(device) == 0);

    // ---- Queue core: one graphics queue, strict order machine.
    std::uint64_t queue = 0;
    CHECK(are_vk_queue_core_create(device, &queue) == ARE_VK_CORE_OK);
    std::uint64_t other = 0;
    CHECK(are_vk_queue_core_create(device, &other) == ARE_VK_CORE_QUEUE_ORDER);
    // The queue is a live device child: the device cannot be destroyed under it.
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_destroy(device) == 2);
    CHECK(are_vk_queue_core_create(987654321, &other) == ARE_VK_CORE_UNKNOWN_HANDLE);
    CHECK(other == 0);
    std::uint64_t seq1 = 0, seq2 = 0;
    CHECK(are_vk_queue_begin_submit(queue, &seq1) == ARE_VK_CORE_OK);
    CHECK(are_vk_queue_begin_submit(queue, &seq2) == ARE_VK_CORE_QUEUE_ORDER);
    CHECK(are_vk_queue_begin_present(queue, &seq2) == ARE_VK_CORE_QUEUE_ORDER);
    CHECK(are_vk_queue_end_present(queue, seq1) == ARE_VK_CORE_QUEUE_ORDER);
    CHECK(are_vk_queue_end_submit(queue, seq1 + 1) == ARE_VK_CORE_QUEUE_ORDER);
    CHECK(are_vk_queue_end_submit(queue, seq1) == ARE_VK_CORE_OK);
    CHECK(are_vk_queue_begin_present(queue, &seq2) == ARE_VK_CORE_OK);
    CHECK(seq2 > seq1);
    CHECK(are_vk_queue_end_present(queue, seq2) == ARE_VK_CORE_OK);
    CHECK(are_vk_queue_submit_count(queue) == 1);
    CHECK(are_vk_queue_present_count(queue) == 1);
    CHECK(are_vk_queue_begin_submit(0, &seq1) == ARE_VK_CORE_UNKNOWN_HANDLE);

    // ---- Deterministic ARE frames through the ResourceQueue, two replays.
    const auto tri = triangle();
    std::vector<std::uint8_t> rgba_a(16 * 16 * 4, 0), rgba_b(16 * 16 * 4, 0);
    std::vector<float> depth_a(16 * 16, 1.0f), depth_b(16 * 16, 1.0f);
    std::uint64_t c0 = 0, c1 = 0, c2 = 0, d0 = 0, d1 = 0, d2 = 0;
    CHECK(are_vk_queue_render_packed(queue, 16, 16, tri.data(), 1,
                                     rgba_a.data(), rgba_a.size(),
                                     depth_a.data(), depth_a.size(),
                                     &c0, &c1, &c2) == ARE_VK_CORE_OK);
    CHECK(are_vk_queue_render_packed(queue, 16, 16, tri.data(), 1,
                                     rgba_b.data(), rgba_b.size(),
                                     depth_b.data(), depth_b.size(),
                                     &d0, &d1, &d2) == ARE_VK_CORE_OK);
    CHECK(rgba_a == rgba_b);
    CHECK(depth_a == depth_b);
    CHECK(c0 == d0 && c1 == d1 && c2 == d2);
    CHECK(c0 >= c1 && c1 >= c2 && c2 > 0);
    CHECK(write_frame(out + "/core-frame-A.rgba", rgba_a.data(), rgba_a.size()));
    CHECK(write_frame(out + "/core-frame-A.depth", depth_a.data(),
                      depth_a.size() * sizeof(float)));
    // Malformed packed data must roll back atomically and leave the frame alone.
    auto malformed = triangle();
    malformed[0] = std::numeric_limits<double>::quiet_NaN();
    std::vector<std::uint8_t> rgba_bad(16 * 16 * 4, 0xAB);
    std::vector<float> depth_bad(16 * 16, -1.0f);
    CHECK(are_vk_queue_render_packed(queue, 16, 16, malformed.data(), 1,
                                     rgba_bad.data(), rgba_bad.size(),
                                     depth_bad.data(), depth_bad.size(),
                                     &d0, &d1, &d2) == ARE_VK_CORE_NATIVE_REJECTED);
    CHECK(rgba_bad[0] == 0xAB && depth_bad[0] == -1.0f);
    // Invalid extents and sizes fail closed.
    CHECK(are_vk_queue_render_packed(queue, 0, 16, tri.data(), 1,
                                     rgba_bad.data(), rgba_bad.size(),
                                     depth_bad.data(), depth_bad.size(),
                                     &d0, &d1, &d2) == ARE_VK_CORE_INVALID_ARGUMENT);
    CHECK(are_vk_queue_render_packed(queue, 16, 16, tri.data(), 1,
                                     rgba_bad.data(), 3, depth_bad.data(),
                                     depth_bad.size(), &d0, &d1, &d2)
          == ARE_VK_CORE_INVALID_ARGUMENT);

    // Oversized draws are rejected before any size arithmetic or allocation,
    // including counts whose byte size would wrap std::size_t.
    for (const std::uint64_t huge : {std::uint64_t(200001),
                                     std::numeric_limits<std::uint64_t>::max() / 184 + 2,
                                     std::numeric_limits<std::uint64_t>::max()}) {
        CHECK(are_vk_queue_render_packed(queue, 16, 16, tri.data(), huge,
                                         rgba_bad.data(), rgba_bad.size(),
                                         depth_bad.data(), depth_bad.size(),
                                         &d0, &d1, &d2) == ARE_VK_CORE_OUT_OF_BUDGET);
        CHECK(rgba_bad[0] == 0xAB && depth_bad[0] == -1.0f);
    }
    // Rendering leaves no helper resource behind: only the queue child is live.
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_live_bytes(device) == 0);

    // ---- Swapchain ownership machine (16x16 valid size).
    std::uint64_t swap = 0;
    CHECK(are_vk_swapchain_create(device, 16, 16, &swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_image_count(swap) == 2);
    CHECK(are_vk_swapchain_live_bytes(swap) == 16ull * 16 * (4 + 4) * 2);
    CHECK(are_vk_device_core_live_objects(device) == 3);  // queue + two images
    std::uint32_t index = 9;
    CHECK(are_vk_swapchain_acquire(swap, &index) == ARE_VK_CORE_OK);
    CHECK(index == 0);
    // Ownership: store without acquired state, present without render.
    CHECK(are_vk_swapchain_store(swap, 1, rgba_a.data(), rgba_a.size(),
                                 depth_a.data(), depth_a.size())
          == ARE_VK_CORE_OWNERSHIP);
    CHECK(are_vk_swapchain_presented(swap, 0) == ARE_VK_CORE_OWNERSHIP);
    CHECK(!are_vk_swapchain_rendered(swap, 0));
    CHECK(are_vk_swapchain_store(swap, 0, rgba_a.data(), rgba_a.size(),
                                 depth_a.data(), depth_a.size()) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_rendered(swap, 0));
    // Ownership: render into an un-acquired image stays rejected.
    CHECK(are_vk_swapchain_store(swap, 0, rgba_a.data(), rgba_a.size(),
                                 depth_a.data(), depth_a.size())
          == ARE_VK_CORE_OWNERSHIP);
    // Frame of record survives until the slot is released again.
    std::vector<std::uint8_t> copy_rgba(16 * 16 * 4, 0);
    std::vector<float> copy_depth(16 * 16, 1.0f);
    CHECK(are_vk_swapchain_copy_frame(swap, 0, copy_rgba.data(), copy_rgba.size(),
                                      copy_depth.data(), copy_depth.size())
          == ARE_VK_CORE_OK);
    CHECK(copy_rgba == rgba_a);
    CHECK(copy_depth == depth_a);
    CHECK(are_vk_swapchain_presented(swap, 0) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_presented(swap, 0) == ARE_VK_CORE_OWNERSHIP);
    std::uint32_t second = 9;
    CHECK(are_vk_swapchain_acquire(swap, &second) == ARE_VK_CORE_OK);
    // Vulkan does not promise increasing image indices; released slot 0 is valid.
    CHECK(second == 0);
    // Stale swapchain: after retire nothing succeeds until re-creation.
    CHECK(are_vk_swapchain_retire(swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_stale(swap));
    CHECK(are_vk_swapchain_acquire(swap, &index) == ARE_VK_CORE_STALE);
    CHECK(are_vk_swapchain_store(swap, 1, rgba_a.data(), rgba_a.size(),
                                 depth_a.data(), depth_a.size()) == ARE_VK_CORE_STALE);
    CHECK(are_vk_swapchain_presented(swap, 1) == ARE_VK_CORE_STALE);
    // Destroyed handles never succeed and never crash.
    CHECK(are_vk_swapchain_destroy(swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_acquire(swap, &index) == ARE_VK_CORE_UNKNOWN_HANDLE);
    CHECK(are_vk_swapchain_destroy(swap) == ARE_VK_CORE_UNKNOWN_HANDLE);
    CHECK(are_vk_swapchain_copy_frame(swap, 0, copy_rgba.data(), copy_rgba.size(),
                                      copy_depth.data(), copy_depth.size())
          == ARE_VK_CORE_UNKNOWN_HANDLE);
    // Leak accounting: only the queue child stays live after swapchain destroy.
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_live_bytes(device) == 0);
    CHECK(are_vk_device_core_peak_bytes(device) >= 16ull * 16 * 8 * 2);

    // ---- Multiple swapchain lifecycles stay leak-free.
    for (int cycle = 0; cycle < 8; ++cycle) {
        std::uint64_t round = 0;
        CHECK(are_vk_swapchain_create(device, 16, 16, &round) == ARE_VK_CORE_OK);
        for (std::uint32_t image = 0; image < 2; ++image) {
            (void)image;
            std::uint32_t got = 9;
            CHECK(are_vk_swapchain_acquire(round, &got) == ARE_VK_CORE_OK);
            CHECK(got < 2);
            CHECK(are_vk_swapchain_store(round, got, rgba_a.data(), rgba_a.size(),
                                         depth_a.data(), depth_a.size())
                  == ARE_VK_CORE_OK);
            CHECK(are_vk_swapchain_presented(round, got) == ARE_VK_CORE_OK);
        }
        CHECK(are_vk_swapchain_destroy(round) == ARE_VK_CORE_OK);
    }
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_live_bytes(device) == 0);

    // ---- Budget: a tiny device core refuses large swapchains.
    std::uint64_t tiny = 0;
    CHECK(are_vk_device_core_create(128, &tiny) == 0);
    std::uint64_t none = 0;
    CHECK(are_vk_swapchain_create(tiny, 64, 64, &none) == ARE_VK_CORE_OUT_OF_BUDGET);
    CHECK(none == 0);
    // A refused swapchain rolls its reservation back completely.
    CHECK(are_vk_device_core_live_objects(tiny) == 0);
    CHECK(are_vk_device_core_live_bytes(tiny) == 0);
    // ...and was never live: the peak stays within the 128-byte budget.
    CHECK(are_vk_device_core_peak_bytes(tiny) == 0);
    CHECK(are_vk_swapchain_create(987654321, 16, 16, &none) == ARE_VK_CORE_UNKNOWN_HANDLE);
    CHECK(are_vk_swapchain_create(tiny, 0, 16, &none) == ARE_VK_CORE_INVALID_ARGUMENT);
    CHECK(are_vk_swapchain_create(tiny, 4097, 16, &none) == ARE_VK_CORE_INVALID_ARGUMENT);
    CHECK(are_vk_device_core_destroy(tiny) == 0);

    // ---- Device destroy fails while objects leak; passes after cleanup.
    std::uint64_t leaky_device = 0, leaky_swap = 0;
    CHECK(are_vk_device_core_create(1024 * 1024, &leaky_device) == 0);
    CHECK(are_vk_swapchain_create(leaky_device, 16, 16, &leaky_swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_destroy(leaky_device) == 2);
    CHECK(are_vk_swapchain_destroy(leaky_swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_destroy(leaky_device) == 0);
    CHECK(are_vk_device_core_destroy(leaky_device) == 1);

    CHECK(are_vk_device_core_destroy(device) == 2);  // queue still live
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_OK);
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_UNKNOWN_HANDLE);
    CHECK(are_vk_device_core_live_objects(device) == 0);
    CHECK(are_vk_device_core_destroy(device) == 0);
    // A destroyed device never serves the arena again.
    CHECK(are_vk_queue_core_create(device, &other) == ARE_VK_CORE_UNKNOWN_HANDLE);

    // ---- XCB window admission (needs a real display; skipped when absent).
    if (const char* display = std::getenv("DISPLAY")) {
        if (*display) {
            int status = are_xcb_window_status(nullptr, 1, nullptr, nullptr, nullptr);
            CHECK(status == ARE_XCB_WINDOW_INVALID);
        }
    }
    (void)dummy_entry;
    std::printf("ARE_WSI_CORE_NATIVE_PASS %llu %llu %llu\n",
                static_cast<unsigned long long>(c0),
                static_cast<unsigned long long>(c1),
                static_cast<unsigned long long>(c2));
    return 0;
}
