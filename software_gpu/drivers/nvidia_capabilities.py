"""Opt-in Linux NVIDIA PCI/module inventory, not GPU admission or rendering."""
import argparse
import hashlib
import json
from pathlib import Path
import platform
import re

UPSTREAM_REFERENCE = "c6029f9042d7d41310775681434084a4aaf5a1a6"
_BDF = re.compile(r"[0-9a-f]{4}:[0-9a-f]{2}:[0-9a-f]{2}\.[0-7]\Z")


def _text(path):
    with path.open("rb") as stream:
        raw = stream.read(4097)
    if len(raw) > 4096:
        raise ValueError("oversized sysfs attribute")
    value = raw.decode("ascii").strip()
    if not value or not value.isprintable():
        raise ValueError("invalid sysfs attribute")
    return value


def _hex(path, digits):
    value = _text(path)
    if not re.fullmatch(r"0x[0-9a-fA-F]{%d}" % digits, value):
        raise ValueError("invalid hexadecimal sysfs attribute")
    return int(value, 16)


def _optional(path):
    try:
        return _text(path)
    except FileNotFoundError:
        return None


def _scan_pci(pci_root, module_root):
    """Classify visible PCI graphics functions; paths are injectable for tests only."""
    devices, errors = [], []
    try:
        entries = sorted(pci_root.iterdir(), key=lambda p: p.name)
    except OSError as exc:
        return devices, ["pci-inventory:" + type(exc).__name__]
    for path in entries:
        if not _BDF.fullmatch(path.name):
            errors.append("invalid-pci-address")
            continue
        try:
            if _hex(path / "vendor", 4) != 0x10DE:
                continue
            if _hex(path / "class", 6) >> 16 != 0x03:
                continue
            device_id = _hex(path / "device", 4)
        except (OSError, ValueError) as exc:
            errors.append(path.name + ":attributes:" + type(exc).__name__)
            continue
        item = {"pci_address": path.name, "vendor_id": "0x10de",
                "device_id": f"0x{device_id:04x}", "binding": "unknown",
                "module_name": None, "module_version": None,
                "module_srcversion": None, "configured_userspace_version": None,
                "configured_gsp_abi": None}
        devices.append(item)
        try:
            try:
                (path / "driver").lstat()
            except FileNotFoundError:
                item["binding"] = "unbound"
                continue
            driver = (path / "driver").resolve(strict=True)
            if not driver.is_dir():
                raise ValueError("invalid driver target")
            module_link = driver / "module"
            try:
                module_link.lstat()
            except FileNotFoundError:
                item["binding"] = "other"
                continue
            if not module_link.is_symlink():
                raise ValueError("invalid module link")
            module = module_link.resolve(strict=True)
            if module.parent != module_root.resolve(strict=True) or not module.is_dir():
                raise ValueError("module target outside visible module tree")
            item["module_name"] = module.name
            item["binding"] = {"nvidia_rs": "nvdriver", "nvidia": "nvidia"}.get(module.name, "other")
            item["module_version"] = _optional(module / "version")
            item["module_srcversion"] = _optional(module / "srcversion")
            if module.name == "nvidia_rs":
                item["configured_userspace_version"] = _optional(module / "parameters/driver_version")
                item["configured_gsp_abi"] = _optional(module / "parameters/gsp_abi")
        except (OSError, ValueError, RuntimeError) as exc:
            errors.append(path.name + ":binding-or-metadata:" + type(exc).__name__)
    return devices, errors


def probe():
    """Observe this process's actual sysfs view, without loading modules or libraries."""
    system = platform.system()
    devices, errors = [], []
    if system != "Linux":
        status = "unsupported-platform"
    else:
        devices, errors = _scan_pci(Path("/sys/bus/pci/devices"), Path("/sys/module"))
        status = ("scan-incomplete" if errors else "observed" if devices
                  else "no-nvidia-pci-device-visible")
    return {"schema": "are.nvidia-capabilities.v1", "status": status,
            "system": system, "kernel_release": platform.release(),
            "architecture": platform.machine(), "visible_devices": devices,
            "scan_errors": errors, "upstream_reference_sha": UPSTREAM_REFERENCE,
            "probe_source_sha256": hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
            "default_backend": "are-cpu", "hardware_backend_enabled": False,
            "loaded_upstream_revision_verified": False, "userspace_abi_verified": False,
            "render_verified": False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.parse_args()
    print(json.dumps(probe(), sort_keys=True, indent=2))


if __name__ == "__main__":
    main()
