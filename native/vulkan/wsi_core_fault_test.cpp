// REAL C++17 failure-path tests for the ARE Vulkan device/queue/swapchain cores.
// Part 1 injects genuine allocation failures (replaced global operator new) at
// EVERY allocation point of swapchain creation and packed rendering and proves
// that each failure is reported as ARE_VK_CORE_OUT_OF_BUDGET with a complete
// rollback: no exception crosses the C ABI, no arena bytes, device accounting
// or output buffers are left behind. Each failure ordinal runs in its own
// forked process (POSIX only, like the verifier that builds this file), so all
// ordinals start from the same allocator state. Part 2 drives the queue and swapchain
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

#include <sys/wait.h>
#include <unistd.h>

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

// Outcome of one isolated probe (child exit status). CHECK failures exit 1.
constexpr int kProbeRolledBack = 0;   // the nth allocation failed; rollback verified
constexpr int kProbeCompleted = 3;    // fewer than nth allocations: the call succeeded

// Runs one probe in a forked child. Containers keep capacity (hash buckets,
// vector storage) after a rolled-back attempt, so in-process probes would start
// from different allocator states and consecutive ordinals could skip a failure
// point. Every child instead starts from the IDENTICAL parent state, so ordinal
// nth is exactly the nth allocation of a first attempt. Called only while the
// process is single-threaded.
template <typename Probe>
int isolated(Probe probe) {
    std::fflush(nullptr);
    const pid_t child = fork();
    if (child < 0) return -1;
    if (child == 0) _exit(probe());
    int status = 0;
    if (waitpid(child, &status, 0) != child || !WIFEXITED(status)) return -1;
    return WEXITSTATUS(status);
}

// Sweeps ordinals 1, 2, ... until a probe completes without an injected failure.
template <typename Probe>
int sweep(Probe probe, long* failures) {
    for (long nth = 1; ; ++nth) {
        CHECK(nth < kSweepLimit);
        const int outcome = isolated([&] { return probe(nth); });
        if (outcome == kProbeCompleted) return 0;
        CHECK(outcome == kProbeRolledBack);
        ++*failures;
    }
}

// Budget fits EXACTLY one two-image 16x16 swapchain: any arena byte leaked by
// the failed attempt makes the disarmed retry in the same process impossible.
int swapchain_probe(std::uint64_t device, long nth) {
    std::uint64_t swap = 77;
    arm(nth);
    const int status = are_vk_swapchain_create(device, 16, 16, &swap);
    const bool fired = disarm();
    if (fired) {
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET);
        CHECK(swap == 0);
        CHECK(are_vk_device_core_live_objects(device) == 0);
        CHECK(are_vk_device_core_live_bytes(device) == 0);
        CHECK(are_vk_swapchain_create(device, 16, 16, &swap) == ARE_VK_CORE_OK);
    } else {
        CHECK(status == ARE_VK_CORE_OK);
    }
    CHECK(swap != 0);
    CHECK(are_vk_device_core_live_objects(device) == 2);
    CHECK(are_vk_device_core_live_bytes(device) == kFrameBytes * 2);

    // Storing a frame needs no temporary memory: with EVERY allocation armed
    // to fail it still succeeds, and the frame reads back exactly.
    std::vector<std::uint8_t> rgba(16 * 16 * 4, 9), back(16 * 16 * 4);
    std::vector<float> depth(16 * 16, 0.25f), back_depth(16 * 16);
    std::uint32_t index = 9;
    CHECK(are_vk_swapchain_acquire(swap, &index) == ARE_VK_CORE_OK);
    arm(1);
    const int stored = are_vk_swapchain_store(swap, index, rgba.data(), rgba.size(),
                                              depth.data(), depth.size());
    CHECK(!disarm());
    CHECK(stored == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_copy_frame(swap, index, back.data(), back.size(),
                                      back_depth.data(), back_depth.size())
              == ARE_VK_CORE_OK);
    CHECK(back == rgba && back_depth == depth);
    CHECK(are_vk_swapchain_presented(swap, index) == ARE_VK_CORE_OK);
    CHECK(are_vk_swapchain_destroy(swap) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_live_objects(device) == 0);
    CHECK(are_vk_device_core_live_bytes(device) == 0);
    return fired ? kProbeRolledBack : kProbeCompleted;
}

// Budget fits EXACTLY one packed triangle buffer plus one 16x16 image.
int render_probe(std::uint64_t device, std::uint64_t queue, long nth) {
    const auto tri = triangle();
    std::vector<std::uint8_t> rgba(16 * 16 * 4, 0xAB);
    std::vector<float> depth(16 * 16, -1.0f);
    std::uint64_t c0 = 7, c1 = 7, c2 = 7;
    arm(nth);
    int status = are_vk_queue_render_packed(
        queue, 16, 16, tri.data(), 1, rgba.data(), rgba.size(),
        depth.data(), depth.size(), &c0, &c1, &c2);
    const bool fired = disarm();
    if (fired) {
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET);
        // A failed render never touches the caller's frame or counters.
        CHECK(c0 == 7 && c1 == 7 && c2 == 7);
        for (const auto value : rgba) CHECK(value == 0xAB);
        for (const auto value : depth) CHECK(value == -1.0f);
        CHECK(are_vk_device_core_live_objects(device) == 1);  // the queue only
        CHECK(are_vk_device_core_live_bytes(device) == 0);
        status = are_vk_queue_render_packed(
            queue, 16, 16, tri.data(), 1, rgba.data(), rgba.size(),
            depth.data(), depth.size(), &c0, &c1, &c2);
    }
    CHECK(status == ARE_VK_CORE_OK);
    CHECK(c0 == 169 && c1 == 66 && c2 == 66);
    CHECK(rgba[0] != 0xAB && depth[0] == 1.0f);
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_device_core_live_bytes(device) == 0);
    return fired ? kProbeRolledBack : kProbeCompleted;
}

// Queue registration itself: a failed create leaves no device child behind.
int queue_probe(std::uint64_t device, long nth) {
    std::uint64_t queue = 77;
    arm(nth);
    const int status = are_vk_queue_core_create(device, &queue);
    const bool fired = disarm();
    if (fired) {
        CHECK(status == ARE_VK_CORE_OUT_OF_BUDGET && queue == 0);
        CHECK(are_vk_device_core_live_objects(device) == 0);
        CHECK(are_vk_queue_core_create(device, &queue) == ARE_VK_CORE_OK);
    } else {
        CHECK(status == ARE_VK_CORE_OK);
    }
    CHECK(queue != 0);
    CHECK(are_vk_device_core_live_objects(device) == 1);
    CHECK(are_vk_queue_core_destroy(queue) == ARE_VK_CORE_OK);
    CHECK(are_vk_device_core_live_objects(device) == 0);
    return fired ? kProbeRolledBack : kProbeCompleted;
}

int allocation_failure_sweep(long* swap_failures, long* render_failures) {
    // The parent only creates the fixtures; every probe runs in its own child,
    // so the fixtures below stay in their first-use state for each ordinal.
    std::uint64_t device = 0;
    CHECK(are_vk_device_core_create(kFrameBytes * 2, &device) == 0);
    if (int status = sweep([&](long nth) { return swapchain_probe(device, nth); },
                           swap_failures))
        return status;
    CHECK(*swap_failures > 0);
    CHECK(are_vk_device_core_live_objects(device) == 0);

    long queue_failures = 0;
    if (int status = sweep([&](long nth) { return queue_probe(device, nth); },
                           &queue_failures))
        return status;
    CHECK(queue_failures > 0);
    CHECK(are_vk_device_core_destroy(device) == 0);

    CHECK(are_vk_device_core_create(sizeof(triangle()) + kFrameBytes, &device) == 0);
    std::uint64_t queue = 0;
    CHECK(are_vk_queue_core_create(device, &queue) == ARE_VK_CORE_OK);
    if (int status = sweep(
            [&](long nth) { return render_probe(device, queue, nth); },
            render_failures))
        return status;
    CHECK(*render_failures > 0);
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
