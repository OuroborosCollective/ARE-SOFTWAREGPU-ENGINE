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
- `wolfram-raster-parity.txt` records a Wolfram Language result for the raster
  sample counts only: 169 candidates, 66 covered, 66 shaded, inverse area
  `1/144`, normalized barycentric sum exactly 1. It is a recorded query result
  without executable input or evaluator version, and it contains no frame
  bytes or digests. It is therefore NOT the provenance of the frame digests
  the verifier checks; see "Frame digest provenance" below.

The 32x24 loader baseline receipt is retained as
`final/loader-32x24-receipt.json`. Frame binaries and generated shared objects
are reproducible build products and are intentionally not committed.

## Blocked, not passed

Khronos dEQP-VK was built successfully (1537/1537). The unmodified CTS requests
a Vulkan 1.4 instance and the system loader rejects the honestly Vulkan-1.0 ICD
manifest with `VK_ERROR_INCOMPATIBLE_DRIVER` before the ARE driver entry point.
`cts-blocked.stdout` preserves that fatal output.

A local, uncommitted CTS harness was then capped to Vulkan 1.0 and its default
queue selection was changed from a compute requirement to the graphics queue
actually exposed by this driver. With those harness-only changes:

- `dEQP-VK.api.smoke.create_sampler` passes (1/1). This is a real dEQP test
  result, but a narrow object-creation slice, not WSI or certification.
- `dEQP-VK.api.smoke.triangle` reaches the test and fails at the readback
  buffer because this driver does not implement `TRANSFER_DST` buffers/copies.
- `dEQP-VK.api.smoke.create_shader` fails because only the pinned ARE shader
  pair is admitted.
- `dEQP-VK.wsi.xcb.swapchain.create.min_image_count` reaches surface creation
  and fails with `VK_ERROR_SURFACE_LOST_KHR`. The CTS window is not viewable at
  that point, while the narrow ARE profile deliberately admits only viewable
  windows. No WSI CTS slice passes.

`vulkan_cts_verified` is therefore `false` in the receipt. The manifest was not
raised to 1.4 and no unsupported extension was advertised. This evidence is not
a CTS pass, not Unity certification, and must not close parent #313.

## Review follow-up (after the receipt above)

The files under `final/` and the hashes above belong to commit `061b9be` and
are kept unchanged as that commit's record. The review of PR #373 led to later
source changes (native cores, ICD driver, probe, verifier). Their receipt is
produced by the CI job `ARE Issue 323 native Vulkan XCB WSI` for the PR head
and archived as a workflow artifact; it is not committed here, and the
`final/` receipt must not be read as covering the later sources.

### Frame digest provenance

The verifier no longer attributes frame digests to Wolfram. The RGBA digest
`fd469f0e…10f7` is derived by an independent exact-rational reference
(`software_gpu/drivers/wsi_reference.py`, half-pixel centres, top-left rule,
66 covered samples) and checked byte for byte; the test
`software_gpu/tests/test_vulkan_wsi_reference.py` runs without Vulkan. The
depth digest `441eba93…15d0` is only a regression pin of the native raster:
the exact depth is 1/2 at every covered sample, and the native binary
floating-point interpolation yields `0x1.fffffep-2` (one Float32 ULP below
1/2) at 4 of the 66 samples. The verifier therefore compares depth
numerically with a one-ULP tolerance and reports the deviation in the receipt
(`exact_reference_parity`). An exact evaluation cannot reproduce that depth
digest byte for byte, and no such claim is made.

### Validation layer activation

The validation gate requires the loader to report the Khronos layer inserted
into both the instance and the device call chain (`Insert instance layer`,
`Inserted device layer`, and the layer between `<Loader>` and the driver in
both callstacks). Discovery text alone no longer passes; the unit test proves
this against the real loader log in `final/validation.stdout`.

## Concurrency

Every access to the per-device `ResourceQueue` arena (queue rendering and
swapchain create/store/copy/destroy) runs inside
`are_vk_device_core_with_arena`, under one per-device arena mutex while the
device core is kept alive by shared ownership. No raw arena pointer leaves
`native/vulkan/device.cpp`. Lock order is component mutex, then arena mutex,
then (for accounting only) the device map mutex; the device component never
calls back into queue or swapchain. A queue is a live child of its device, so
a device cannot be destroyed under its queue. `native/vulkan/wsi_core_fault_test.cpp`
injects allocation failures at every allocation point of swapchain creation,
queue creation and packed rendering, and runs five threads on one device; the
verifier executes it plain and under ThreadSanitizer. This checks the
exercised interleavings; it is not a proof of all interleavings.

## Hashes

`SHA256SUMS` covers every other committed file in this directory (it cannot
list itself). Verify with:

```sh
cd evidence/issue323-vulkan-wsi && sha256sum -c SHA256SUMS
```
