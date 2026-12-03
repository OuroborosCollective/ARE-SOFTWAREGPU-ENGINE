// REAL C++17 failure-path tests for the ARE Vulkan device/queue/swapchain cores.
// Part 1 injects genuine allocation failures (replaced global operator new) at
// EVERY allocation point of swapchain creation and packed rendering and proves
// that each failure is reported as ARE_VK_CORE_OUT_OF_BUDGET with a complete
// rollback: no exception crosses the C ABI, no arena bytes, device accounting
// or output buffers are left behind. Part 2 drives the queue and swapchain
// cores of ONE device from several threads; build it with -fsanitize=thread to
// check the single arena synchronization boundary.
#include "device.hpp"
#include "queue.hpp"
#include "swapchain.hpp"

#include <array>
#include <atomic>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <new>
#include <thread>
#include <vector>

namespace {
// Allocation number (1-based, counted while armed) that must fail; 0 = disarmed.
std::atomic<long> g_fail_at{0};
std::atomic<long> g_seen{0};
std::atomic<bool> g_fired{false};

void* allocate(std::size_t size) {
    const long target = g_fail_at.load(std::memory_order_relaxed);
    if (target > 0 && g_seen.fetch_add(1, std::memory_order_relaxed) + 1 == target) {
        g_fired.store(true, std::memory_order_relaxed);
        throw std::bad_alloc();
    }
    if (void* memory = std::malloc(size ? size : 1)) return memory;
    throw std::bad_alloc();
}
void arm(long nth) { g_seen = 0; g_fired = false; g_fail_at = nth; }
bool disarm() { g_fail_at = 0; return g_fired.load(); }
}  // namespace

void* operator new(std::size_t size) { return allocate(size); }
void* operator new[](std::size_t size) { return allocate(size); }
void operator delete(void* memory) noexcept { std::free(memory); }
void operator delete[](void* memory) noexcept { std::free(memory); }
void operator delete(void* memory, std::size_t) noexcept { std::free(memory); }
void operator delete[](void* memory, std::size_t) noexcept { std::free(memory); }

#define CHECK(expr) do { if (!(expr)) { g_fail_at = 0; std::fprintf(stderr, \
    "ARE_WSI_FAULT_ASSERT:%d:%s\n", __LINE__, #expr); return 1; } } while(false)

namespace {

std::array<double, 23> triangle() {
    return {{2,2,0.5, 2,14,0.5, 14,2,0.5, 1,1,1, 1.0/144.0,
             1,0,0, 1,0,0, 1,0,0, 0}};
}

constexpr std::uint64_t kFrameBytes = 16ull * 16 * (4 + sizeof(float));
constexpr long kSweepLimit = 4096;

int allocation_failure_sweep(long* swap_failures, long* render_failures) {
    // Budget fits EXACTLY one two-image 16x16 swapchain: any arena byte leaked
    // by a failed attempt makes the final successful attempt impossible.
    std::uint64_t device = 0;
    CHECK(are_vk_device_core_create(kFrameBytes * 2, &device) == 0);
    for (long nth = 1; ; ++nth) {
        CHECK(nth < kSweepLimit);
        std::uint64_t swap = 77;
        arm(nth);
        const int status = are_vk_swapchain_create(device, 16, 16, &swap);
        const bool fired = disarm();
        if (!fired) {
            CHECK(status == ARE_VK_CORE_OK && swap != 0);
            CHECK(are_vk_device_core_live_objects(device) == 2);
            CHECK(are_vk_device_core_live_bytes(device) == kFrameBytes * 2);
            CHECK(are_vk_swapchain_destroy(swap) == ARE_VK_CORE_OK);
            break;
        }
        ++*swap_failures;
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET);
        CHECK(swap == 0);
        CHECK(are_vk_device_core_live_objects(device) == 0);
        CHECK(are_vk_device_core_live_bytes(device) == 0);
    }
    CHECK(*swap_failures > 0);
    CHECK(are_vk_device_core_destroy(device) == 0);

    // Budget fits EXACTLY one packed triangle buffer plus one 16x16 image.
    const auto tri = triangle();
    CHECK(are_vk_device_core_create(sizeof(tri) + kFrameBytes, &device) == 0);
    std::uint64_t queue = 0;
    CHECK(are_vk_queue_core_create(device, &queue) == ARE_VK_CORE_OK);
    std::vector<std::uint8_t> rgba(16 * 16 * 4, 0xAB);
    std::vector<float> depth(16 * 16, -1.0f);
    for (long nth = 1; ; ++nth) {
        CHECK(nth < kSweepLimit);
        std::uint64_t c0 = 7, c1 = 7, c2 = 7;
        arm(nth);
        const int status = are_vk_queue_render_packed(
            queue, 16, 16, tri.data(), 1, rgba.data(), rgba.size(),
            depth.data(), depth.size(), &c0, &c1, &c2);
        const bool fired = disarm();
        if (!fired) {
            CHECK(status == ARE_VK_CORE_OK);
            CHECK(c0 == 169 && c1 == 66 && c2 == 66);
            CHECK(rgba[0] != 0xAB && depth[0] == 1.0f);
            break;
        }
        ++*render_failures;
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET);
        // A failed render never touches the caller's frame or counters.
        CHECK(c0 == 7 && c1 == 7 && c2 == 7);
        for (const auto value : rgba) CHECK(value == 0xAB);
        for (const auto value : depth) CHECK(value == -1.0f);
        CHECK(are_vk_device_core_live_objects(device) == 1);  // the queue only
        CHECK(are_vk_device_core_live_bytes(device) == 0);
    }
    CHECK(*render_failures > 0);

    // Queue registration itself: a failed create leaves no device child behind.
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_OK);
    long queue_failures = 0;
    for (long nth = 1; ; ++nth) {
        CHECK(nth < kSweepLimit);
        queue = 77;
        arm(nth);
        const int status = are_vk_queue_core_create(device, &queue);
        const bool fired = disarm();
        if (!fired) {
            CHECK(status == ARE_VK_CORE_OK && queue != 0);
            break;
        }
        ++queue_failures;
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET && queue == 0);
        CHECK(are_vk_device_core_live_objects(device) == 0);
    }
    CHECK(queue_failures > 0);
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_destroy(device) == 0);
    return 0;
}

int concurrent_arena_use(unsigned rounds) {
    std::uint64_t device = 0, queue = 0;
    CHECK(are_vk_device_core_create(64ull * 1024 * 1024, &device) == 0);
    CHECK(are_vk_queue_core_create(device, &queue) == ARE_VK_CORE_OK);
    const auto tri = triangle();
    std::atomic<int> failures{0};
    auto render = [&] {
        std::vector<std::uint8_t> rgba(16 * 16 * 4);
        std::vector<float> depth(16 * 16);
        for (unsigned i = 0; i < rounds; ++i) {
            std::uint64_t c0 = 0, c1 = 0, c2 = 0;
            if (are_vk_queue_render_packed(queue, 16, 16, tri.data(), 1,
                                           rgba.data(), rgba.size(), depth.data(),
                                           depth.size(), &c0, &c1, &c2)
                    != ARE_VK_CORE_OK || c1 != 66 || rgba[(2 * 16 + 2) * 4] != 255)
                ++failures;
        }
    };
    auto swapchains = [&] {
        std::vector<std::uint8_t> rgba(16 * 16 * 4, 9), back(16 * 16 * 4);
        std::vector<float> depth(16 * 16, 0.25f), back_depth(16 * 16);
        for (unsigned i = 0; i < rounds; ++i) {
            std::uint64_t swap = 0;
            std::uint32_t index = 9;
            if (are_vk_swapchain_create(device, 16, 16, &swap) != ARE_VK_CORE_OK ||
                are_vk_swapchain_acquire(swap, &index) != ARE_VK_CORE_OK ||
                are_vk_swapchain_store(swap, index, rgba.data(), rgba.size(),
                                       depth.data(), depth.size()) != ARE_VK_CORE_OK ||
                are_vk_swapchain_copy_frame(swap, index, back.data(), back.size(),
                                            back_depth.data(), back_depth.size())
                    != ARE_VK_CORE_OK ||
                back != rgba || back_depth != depth ||
                are_vk_swapchain_presented(swap, index) != ARE_VK_CORE_OK ||
                are_vk_swapchain_destroy(swap) != ARE_VK_CORE_OK)
                ++failures;
        }
    };
    auto other_devices = [&] {
        for (unsigned i = 0; i < rounds; ++i) {
            std::uint64_t d = 0, q = 0;
            if (are_vk_device_core_create(1024 * 1024, &d) != 0 ||
                are_vk_queue_core_create(d, &q) != ARE_VK_CORE_OK ||
                are_vk_device_core_destroy(d) != 2 ||
                are_vk_queue_core_destroy(q) != ARE_VK_CORE_OK ||
                are_vk_device_core_destroy(d) != 0)
                ++failures;
        }
    };
    std::vector<std::thread> threads;
    threads.emplace_back(render);
    threads.emplace_back(render);
    threads.emplace_back(swapchains);
    threads.emplace_back(swapchains);
    threads.emplace_back(other_devices);
    for (auto& thread : threads) thread.join();
    CHECK(failures.load() == 0);
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_live_bytes(device) == 0);
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_destroy(device) == 0);
    return 0;
}

}  // namespace

int main() {
    long swap_failures = 0, render_failures = 0;
    if (int status = allocation_failure_sweep(&swap_failures, &render_failures))
        return status;
    const unsigned rounds = 200;
    if (int status = concurrent_arena_use(rounds)) return status;
    std::printf("ARE_WSI_CORE_FAULT_PASS swapchain_alloc_failures=%ld "
                "render_alloc_failures=%ld threads=5 rounds=%u\n",
                swap_failures, render_failures, rounds);
    return 0;
}
