# Optional NVIDIA / nvdriver support - P0 capability observation

This opt-in diagnostic is additive. It does not change rendering, the existing
CPU Vulkan paths, local learning, application state or the default backend.
It does not load a kernel module, invoke a privileged tool, register an ICD,
load a vendor library or automatically select a GPU.

## Run

From the ARE checkout or installed Python package:

```sh
python -m software_gpu.drivers.nvidia_capabilities
```

Run the unit tests from the ARE checkout only:

```sh
python -m unittest discover -s software_gpu/tests -p test_nvidia_capabilities.py -v
```

Linux: read the real process-visible PCI sysfs tree, filter NVIDIA graphics
functions (vendor 0x10de, PCI base class 0x03), identify the associated kernel
module via its resolved `driver/module` link, and read available version and
nvdriver ABI-configuration metadata. A missing attribute is not a verified
version; a reported `driver_version=auto` or `gsp_abi` is configuration, not a
successful NVIDIA userspace handshake. Containers may expose only a subset of
host devices. Non-graphics NVIDIA PCI devices are intentionally excluded.
A valid bound driver without a separate module entry is classified as `other`;
broken driver/module links still produce an incomplete scan.

The `are.nvidia-capabilities.v1` JSON reports observed devices in PCI-address
order; unknown bindings, incomplete scans and non-Linux hosts never imply GPU
availability. `nvidia` identifies the observed module name (not a distinction
between the official proprietary and open NVIDIA kernel modules); `nvdriver`
identifies the observed `nvidia_rs` binding, not authenticated module bytes.
The pinned upstream source is a reference, not a claim about a loaded binary.
`hardware_backend_enabled`, `loaded_upstream_revision_verified`,
`userspace_abi_verified` and `render_verified` remain false. CPU remains the
default; the probe does not actually route work or render any frame. The source
file digest identifies the diagnostic bytes, not a signed kernel attestation.
The CLI exit status denotes whether diagnostics could be emitted; inspect the
JSON `status` and flags, never interpret exit zero as GPU readiness.

Upstream: [nvdriver source](https://github.com/nvdriver/nvdriver/tree/c6029f9042d7d41310775681434084a4aaf5a1a6)
(MIT). No upstream code, firmware, NVIDIA userspace binaries or driver
installation scripts are vendored. ARE's existing license and notice remain
unchanged. Separate firmware/userspace distribution rights need review.

## Promotion gates (not implemented by this slice)

1. Bind real NVIDIA userspace ABI and Vulkan physical-device identity to the
   observed PCI function and installed module/binary provenance; compare stock
   driver versus nvdriver on a separately authorized Linux GPU test host.
2. Implement opt-in offscreen Vulkan rendering with actual color/depth
   readback. Preserve the existing CPU reference and verify coverage, depth
   ties, clipping, shader precision, ordered submission and failure atomicity.
3. Admit a hardware route only for an explicitly verified feature profile;
   failed or unsupported requests may run the unchanged CPU path if its
   contract supports that request. No silent loss of requested semantics.
4. Measure end-to-end transfer, submission, synchronization and execution on
   real workloads before enabling any adaptive routing. GPU observations stay
   separate from the CPU leaderboard and deterministic simulation authority.
5. CUDA compute and multi-GPU need independent API, device and output gates.
   Do not assume that Vulkan success proves CUDA, WSI, Unity or Firefox.

The initial tests use synthetic sysfs trees for classification only and a
separate real invocation for host diagnostics. No fixture is runtime evidence.
The existing ARE CPU rasterizer and Vulkan reference contracts stay intact.
