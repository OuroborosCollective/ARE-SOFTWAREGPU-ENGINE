// OuroborosCollective - ARE Vulkan device component.
// ARE-owned VkDevice-side admission and bounded resources for the real Khronos
// loader path. Extension advertisement is gated on *actually executable* ICD
// dispatch entries inside the ARE-owned library image, never on intent.
// Resources live in the proven predevice ResourceQueue (RGBA8 + Float32 depth,
// atomic buffer/image lifetime). No Mesa/llvmpipe identity is ever reported.
#pragma once
#include <cstdint>

extern "C" {

// Table kinds for admission checks: 0 = instance-level entries, 1 = device-level.
enum AreVkEntryTable : int {
    ARE_VK_ENTRIES_INSTANCE = 0,
    ARE_VK_ENTRIES_DEVICE = 1,
};

// Bind the ICD dispatch lookup functions (as opaque function pointers taking a
// command name and returning PFN_vkVoidFunction). Entries are only admitted
// when they resolve to executable code inside the ARE-owned library image.
void are_vk_device_bind_entries(void* instance_lookup, void* device_lookup);

// 1 only when EVERY entry required by the named extension resolves to an
// executable function in the bound ARE ICD image for the given table.
int are_vk_device_extension_admitted(const char* name, int table);

// 1 when the extension name is known to the ARE device profile at all.
int are_vk_device_extension_known(const char* name, int table);

// Bounded device resource core. Budget is enforced by the embedded
// ResourceQueue; destroy fails while objects are still live (leak detection).
int are_vk_device_core_create(std::uint64_t budget_bytes, std::uint64_t* out_core);
int are_vk_device_core_destroy(std::uint64_t core);

// Budget accounting; live_bytes == 0 and live_objects == 0 after full cleanup.
std::uint64_t are_vk_device_core_budget_bytes(std::uint64_t core);
std::uint64_t are_vk_device_core_live_bytes(std::uint64_t core);
std::uint64_t are_vk_device_core_live_objects(std::uint64_t core);
std::uint64_t are_vk_device_core_peak_bytes(std::uint64_t core);

// Internal accounting used by the swapchain/queue components (0 = ok).
int are_vk_device_core_account(std::uint64_t core, std::int64_t bytes,
                               std::int64_t objects);

// Scoped, exclusive access to the device-owned ResourceQueue arena. The arena
// is single-threaded by contract, so EVERY access (queue rendering, swapchain
// create/store/copy/destroy) runs inside this call: `fn(arena, context)`
// executes under the per-device arena mutex while the core is kept alive, so
// neither a concurrent arena mutation nor a concurrent device destroy can
// interleave. No raw arena pointer ever leaves the device component.
// Lifetime scope: a running callback keeps the ARENA alive, not the HANDLE.
// are_vk_device_core_destroy succeeds only for a device without live objects;
// queues and swapchains are live objects for their whole lifetime, so none of
// their arena calls can overlap a successful destroy. Only a caller that enters
// the arena of a childless device directly can see the handle unregistered
// while its callback still runs; the callback then finishes on the retained
// arena and later calls with that handle report ARE_VK_ARENA_UNKNOWN_DEVICE.
// `fn` must not call back into are_vk_device_core_with_arena.
enum AreVkArenaAccess : int {
    ARE_VK_ARENA_OK = 0,              // fn ran; *out_result holds its return value
    ARE_VK_ARENA_UNKNOWN_DEVICE = 1,  // unknown/destroyed core or null argument
    ARE_VK_ARENA_EXCEPTION = 2,       // fn threw (e.g. std::bad_alloc); nothing leaked out
};
typedef int (*AreVkArenaFn)(void* arena, void* context);
int are_vk_device_core_with_arena(std::uint64_t core, AreVkArenaFn fn,
                                  void* context, int* out_result);

}  // extern "C"
