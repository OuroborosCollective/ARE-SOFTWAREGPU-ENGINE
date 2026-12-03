// OuroborosCollective - ARE Vulkan device component implementation.
// Admission truth: an extension is announced only when every required dispatch
// entry resolves to executable code inside this ARE-owned library image. The
// device core owns a bounded predevice ResourceQueue arena with leak-checked
// byte/object accounting. Fail closed everywhere; never fabricate success.
#include "device.hpp"
#include "resource_queue.hpp"

#include <cstdint>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <unordered_map>
#include <vector>

#if !defined(_WIN32)
#include <dlfcn.h>
#endif

namespace {

using are::vulkan::predevice::ResourceQueue;

// Exactly the exported type of are_vk_lookup_instance/are_vk_lookup_device:
// PFN_vkVoidFunction (*)(const char*). Calling them through any other function
// type would be undefined behaviour.
#if defined(_WIN32)
using VoidFn = void (__stdcall*)();
#else
using VoidFn = void (*)();
#endif
using LookupFn = VoidFn (*)(const char*);

struct DeviceCore {
    explicit DeviceCore(std::uint64_t budget) : arena(budget), budget(budget) {}
    ResourceQueue arena;
    // The single synchronization boundary for every arena access. Taken only
    // by are_vk_device_core_with_arena, never while g_mutex is held.
    std::mutex arena_mutex;
    std::uint64_t budget;
    std::uint64_t live_bytes = 0;
    std::uint64_t live_objects = 0;
    std::uint64_t peak_bytes = 0;
};

std::mutex g_mutex;
std::uint64_t g_next_core = 1;
// shared_ptr: an arena user keeps its core alive across a concurrent destroy.
std::unordered_map<std::uint64_t, std::shared_ptr<DeviceCore>> g_cores;

struct Entry {
    const char* extension;
    int table;
    const char* required[8];
};

// The only extensions the ARE device profile may ever announce. Everything
// else is unknown and must never report success.
constexpr Entry kExtensions[] = {
    {"VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE,
     {"vkDestroySurfaceKHR", "vkGetPhysicalDeviceSurfaceSupportKHR",
      "vkGetPhysicalDeviceSurfaceCapabilitiesKHR",
      "vkGetPhysicalDeviceSurfaceFormatsKHR",
      "vkGetPhysicalDeviceSurfacePresentModesKHR", nullptr}},
    {"VK_KHR_xcb_surface", ARE_VK_ENTRIES_INSTANCE,
     {"vkCreateXcbSurfaceKHR", "vkGetPhysicalDeviceXcbPresentationSupportKHR",
      nullptr}},
    {"VK_KHR_swapchain", ARE_VK_ENTRIES_DEVICE,
     {"vkCreateSwapchainKHR", "vkDestroySwapchainKHR", "vkGetSwapchainImagesKHR",
      "vkAcquireNextImageKHR", "vkQueuePresentKHR", nullptr}},
};

const Entry* find_entry(const char* name, int table) {
    for (const auto& entry : kExtensions)
        if (entry.table == table && !std::strcmp(entry.extension, name))
            return &entry;
    return nullptr;
}

LookupFn g_instance_lookup = nullptr;
LookupFn g_device_lookup = nullptr;
std::string g_image_path;

VoidFn lookup(const char* name, int table) {
    LookupFn fn = table == ARE_VK_ENTRIES_DEVICE ? g_device_lookup : g_instance_lookup;
    return fn ? fn(name) : nullptr;
}

// "Executable entry" means: the resolved function pointer is real code inside
// the same ARE-owned library image that exports the ICD interface.
bool executable_in_are_image(VoidFn fn) {
    if (!fn) return false;
#if defined(_WIN32)
    return true;  // Non-null entries only on platforms without dladdr.
#else
    Dl_info self{}, target{};
    if (!dladdr(reinterpret_cast<const void*>(&executable_in_are_image), &self))
        return false;
    if (!dladdr(reinterpret_cast<const void*>(fn), &target) ||
        !target.dli_fname || !self.dli_fname)
        return false;
    return !std::strcmp(target.dli_fname, self.dli_fname);
#endif
}

}  // namespace

extern "C" void are_vk_device_bind_entries(void* instance_lookup,
                                           void* device_lookup) {
    std::lock_guard<std::mutex> guard(g_mutex);
    g_instance_lookup = reinterpret_cast<LookupFn>(instance_lookup);
    g_device_lookup = reinterpret_cast<LookupFn>(device_lookup);
}

extern "C" int are_vk_device_extension_known(const char* name, int table) {
    if (!name) return 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    return find_entry(name, table) ? 1 : 0;
}

extern "C" int are_vk_device_extension_admitted(const char* name, int table) {
    if (!name) return 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    const Entry* entry = find_entry(name, table);
    if (!entry) return 0;
    // VK_KHR_xcb_surface is meaningless without the surface core extension.
    if (entry->table == ARE_VK_ENTRIES_INSTANCE &&
        !std::strcmp(entry->extension, "VK_KHR_xcb_surface")) {
        const Entry* surface = find_entry("VK_KHR_surface", ARE_VK_ENTRIES_INSTANCE);
        if (!surface) return 0;
        for (auto name2 = surface->required; *name2; ++name2)
            if (!executable_in_are_image(lookup(*name2, ARE_VK_ENTRIES_INSTANCE)))
                return 0;
    }
    for (auto required = entry->required; *required; ++required)
        if (!executable_in_are_image(lookup(*required, table)))
            return 0;
    return 1;
}

extern "C" int are_vk_device_core_create(std::uint64_t budget_bytes,
                                         std::uint64_t* out_core) {
    if (!out_core || !budget_bytes) return 1;
    *out_core = 0;
    std::lock_guard<std::mutex> guard(g_mutex);
    if (g_next_core == 0) return 1;
    try {
        auto core = std::make_shared<DeviceCore>(budget_bytes);
        *out_core = g_next_core++;
        g_cores.emplace(*out_core, std::move(core));
        return 0;
    } catch (...) {
        return 1;
    }
}

extern "C" int are_vk_device_core_destroy(std::uint64_t core) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    if (it == g_cores.end()) return 1;  // unknown or already destroyed handle
    // Leaked objects fail closed: never silently drop unreleased resources.
    if (it->second->live_bytes || it->second->live_objects) return 2;
    g_cores.erase(it);
    return 0;
}

extern "C" std::uint64_t are_vk_device_core_budget_bytes(std::uint64_t core) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    return it == g_cores.end() ? 0 : it->second->budget;
}

extern "C" std::uint64_t are_vk_device_core_live_bytes(std::uint64_t core) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    return it == g_cores.end() ? 0 : it->second->live_bytes;
}

extern "C" std::uint64_t are_vk_device_core_live_objects(std::uint64_t core) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    return it == g_cores.end() ? 0 : it->second->live_objects;
}

extern "C" std::uint64_t are_vk_device_core_peak_bytes(std::uint64_t core) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    return it == g_cores.end() ? 0 : it->second->peak_bytes;
}

extern "C" int are_vk_device_core_account(std::uint64_t core, std::int64_t bytes,
                                          std::int64_t objects) {
    std::lock_guard<std::mutex> guard(g_mutex);
    auto it = g_cores.find(core);
    if (it == g_cores.end()) return 1;
    DeviceCore& state = *it->second;
    if (bytes < 0 && state.live_bytes < static_cast<std::uint64_t>(-bytes)) return 2;
    if (objects < 0 && state.live_objects < static_cast<std::uint64_t>(-objects)) return 2;
    state.live_bytes = static_cast<std::uint64_t>(
        static_cast<std::int64_t>(state.live_bytes) + bytes);
    state.live_objects = static_cast<std::uint64_t>(
        static_cast<std::int64_t>(state.live_objects) + objects);
    if (state.live_bytes > state.peak_bytes) state.peak_bytes = state.live_bytes;
    return 0;
}

extern "C" int are_vk_device_core_with_arena(std::uint64_t core,
                                             AreVkArenaFn fn, void* context,
                                             int* out_result) {
    if (!fn || !out_result) return ARE_VK_ARENA_UNKNOWN_DEVICE;
    std::shared_ptr<DeviceCore> state;
    {
        std::lock_guard<std::mutex> guard(g_mutex);
        auto it = g_cores.find(core);
        if (it == g_cores.end()) return ARE_VK_ARENA_UNKNOWN_DEVICE;
        state = it->second;
    }
    // g_mutex is released first, so the lock order is always
    // caller mutex -> arena_mutex -> (accounting) g_mutex, never the reverse.
    std::lock_guard<std::mutex> arena_guard(state->arena_mutex);
    try {
        *out_result = fn(&state->arena, context);
        return ARE_VK_ARENA_OK;
    } catch (...) {
        // No exception may cross the C ABI; the callback owns its rollback.
        return ARE_VK_ARENA_EXCEPTION;
    }
}
