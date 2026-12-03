# Experimental ARE Vulkan CPU ICD: real XCB WSI (not Unity certification)

The native/vulkan/wsi_xcb.cpp native transport and
software_gpu/drivers/weighted_icd.py expose a real XCB window Vulkan
WSI path onto the existing ARE C++17 CPU raster. The calling application's
real XCB connection and window are used, not a surrogate. The native backend
performs checked XCB PutImage and independent X Server GetImage per present.
The ICD also links the separate native/vulkan/device.cpp, queue.cpp and
swapchain.cpp cores. Extension advertisement requires executable entries in
the ARE-owned DSO; device/queue/swapchain ownership and budget accounting are
enforced in native code rather than only in Python.

## Narrow supported profile

- Developer opt-in, Vulkan 1.0 on Linux XCB, depth-24 TrueColor, little-endian.
- Two FIFO swapchain RGBA8 images and an associated D32_SFLOAT render target.
- One graphics queue, bounded allocations, opaque-alpha color presentation.
- Pinned known SPIR-V shader pair with 24-byte position/RGB vertex format.
- Acquire/fence/semaphore handling; resized surface makes old swapchain stale.
- Strict reject on unsupported feature, invalid window, wrong size or failed
  real readback; neither successes nor timings are invented.
- No system-wide ICD registration or changes to existing Unity processes.

## Reproduction

The dedicated workflow .github/workflows/are-vulkan-wsi-xcb.yml runs
software_gpu.drivers.verify_vulkan_wsi on an isolated Ubuntu Xvfb display.
A genuine Khronos Vulkan Loader and native client create an ARE PhysicalDevice,
VkDevice/Queue, real VkSurfaceKHR, VkSwapchainKHR, render pass, and call
vkQueueSubmit and vkQueuePresentKHR. A separate XCB GetImage query verifies
actual window pixels; an independent NumPy reference verifies 384 RGB/Depth
samples in each of two distinct frames. Original lib/manifest/probe/source SHA,
frame hashes and negative logs are stored in the receipt.
The Issue 323 verifier additionally runs a 16x16 real-window replay, the native
core ownership/queue-order/budget negatives, allocation-failure injection and a
ThreadSanitizer run of the native cores, and a Khronos Validation Layer pass
with zero Validation Errors whose activation is proven from the loader's
instance and device call chains (discovery text alone does not pass). The
native 16x16 frame is compared with an independent exact-rational reference
(`software_gpu/drivers/wsi_reference.py`): RGBA byte for byte, depth within one
Float32 ULP of the exact value 1/2 (the native interpolation is one ULP low at
4 of 66 samples, so the depth digest is only a native regression pin). The
recorded Wolfram result covers sample counts only, not frame bytes. The
application may destroy its depth attachment before presenting; acquiring with
all images held returns `VK_NOT_READY` for a zero timeout and `VK_TIMEOUT`
after a finite one. The Windows CI job only proves that the
missing XCB backend fails closed; it is not Windows WSI support.

## Explicitly unverified

Khronos CTS; generic Vulkan application shaders; Vulkan 1.1+; Wayland;
Windows WDDM; real Unity 6 Player, Editor or Scene View using ARE; native
Unity-rendered frame; global system driver installation; and gameplay FPS.
The local dEQP-VK build succeeds. The unmodified CTS is rejected before its
first test because it requests a 1.4 instance and the loader refuses the honest
Vulkan-1.0 manifest. With a local, uncommitted harness capped to 1.0 and a
graphics-queue fallback, `dEQP-VK.api.smoke.create_sampler` passes. Triangle,
generic shader and WSI XCB swapchain slices do not: transfer copies and generic
shaders are intentionally unsupported, and the WSI slice reaches surface
creation but reports `VK_ERROR_SURFACE_LOST_KHR` for a not-yet-viewable CTS
window. No WSI CTS slice passes and this is not a CTS certification. The
manifest is not raised to 1.4 to bypass the gate. Do not close parent #313 based
only on this narrow Vulkan XCB proof.
