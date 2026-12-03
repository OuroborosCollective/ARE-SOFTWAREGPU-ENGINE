# Issue 323 evidence: real ARE XCB surface, swapchain and presentation

Commit under test: `061b9be2be6f4eab24ceb738e9f6f6c4917358e9`
(`feat/issue323-vulkan-wsi-xcb`, based on `84b26df695f935b3798d354f0d885b722cbf7ced`).

Protocol: `are.vulkan.issue323-wsi.v1`. The receipt SHA-256 is
`d03ce072b142a760950171e25bd039f51a217c8ad076256f894e92673a209629`.

## Reproduced green

Command:

```sh
xvfb-run -a -s '-screen 0 1280x1024x24' \
  python3 -m software_gpu.drivers.verify_vulkan_wsi \
  /tmp/are-issue323-final --expected-revision 061b9be2be6f4eab24ceb738e9f6f6c4917358e9
```

Observed results:

- Real Khronos Loader client created `VkDevice`, `VkQueue`, a genuine
  `VkSurfaceKHR` from the client's XCB connection/window, a two-image
  `VkSwapchainKHR`, submitted work, and presented.
- Independent XCB `GetImage` observed 120 real window pixels in each 16x16
  frame. Frame A and its replay are byte-identical
  (`d0ecc368f37c40e6d19f811eefe3701eb2633f8943d824c1c8d21db58f6bc6f1`);
  frame B differs (`1ee9d58c7a8516b29b939364be4e2f96d7f6236731947ae431cf6b0ec39291e3`);
  depth is identical (`cc89a7536cecd6e24df402f499c2f16510c33e7f28a2b5e8a4fb20c687a910eb`).
- Native core test passed (`ARE_WSI_CORE_NATIVE_PASS 169 66 66`), including
  ownership transitions, queue ordering, stale swapchain, budget and leak
  negatives.
- Resize made the old swapchain stale; `DISPLAY=:65535` was rejected.
- Khronos Validation Layer was loaded for the replay; no `VUID` message was
  emitted (`validation.stdout`).
- Wolfram Language independently reproduced the raster sample count:
  169 candidates, 66 covered, 66 shaded, inverse area `1/144`, normalized
  barycentric sum exactly 1 (`wolfram-raster-parity.txt`).

The 32x24 loader baseline receipt is retained as
`final/loader-32x24-receipt.json`. Frame binaries and generated shared objects
are reproducible build products and are intentionally not committed.

## Blocked, not passed

Khronos dEQP-VK was built successfully (1537/1537), but the first CTS slice
never reached a test. The unmodified CTS requests a Vulkan 1.4 instance and the
system loader rejects the honestly Vulkan-1.0 ICD manifest with
`VK_ERROR_INCOMPATIBLE_DRIVER` before the ARE driver entry point is called.
A local, uncommitted harness cap to Vulkan 1.0 still failed to reach a test.
`cts-blocked.stdout` preserves the exact fatal output. The manifest was not
raised to 1.4 to bypass this gate.

`vulkan_cts_verified` is therefore `false` in the receipt. This evidence is not
a CTS pass, not Unity certification, and must not close parent #313.

## Concurrency note

`native/vulkan/swapchain.cpp` holds its own translation-unit `g_mutex` while
calling `are_vk_device_core_account`. The latter takes the separate
`g_mutex` in `native/vulkan/device.cpp`; these are distinct statics, so this
call chain does not recursively acquire the same mutex. The native test and
verifier complete without a deadlock. This is an inspection result, not a
thread-sanitizer proof.

## Hashes

`SHA256SUMS` covers the committed evidence files. Verify with:

```sh
cd evidence/issue323-vulkan-wsi && sha256sum -c SHA256SUMS
```
