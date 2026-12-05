# Privacy — ARE SoftwareGPU Diagnostics development source

The add-on sends no data to its author or to any server. It has no analytics,
telemetry, advertising, user account, cookies, remote scripts, content scripts,
or access to browsing history or other tabs. It requests no website access.
The optional `nativeMessaging` permission is requested only when the user
selects **Connect & allow local rendering**. Declining it leaves browser diagnostics
available and the native renderer disconnected.

## Native CPU rendering

The native function requires a separately installed local ARE companion.
The visible explanation beside the connection button names the local transfer
before it begins. Selecting **Connect & allow local rendering** permits the
selected model's numeric geometry and colors, camera values, requested dimensions
and an explicit frame number to be sent to that program through Firefox's local
native-messaging channel. The companion returns CPU-generated RGBA pixels,
depth/request/image hashes, source and binary identities, and native draw
counters. No web server is involved. Source and binary hashes identify the
locally trusted build; they are not remote attestation.

While connected, changing the model or camera sends an updated rendering job.
**Disconnect** stops further transfers and ends the native connection. A new
connection again requires the user to select the explicitly labelled connection
button; the extension does not automatically connect in the background.

**Open local OBJ** reads only the file explicitly selected in the file picker.
Its geometry is parsed locally; referenced materials, images and paths are not
opened or fetched. The model stays in memory in the tab and the local companion
job. The companion accepts no arbitrary path, URL, shell command or shader code.
Closing or disconnecting the tab ends its native connection. The integration
does not enable the separate renderer learning/export services.

Local native messaging is still a transfer outside the extension and browser;
"no server" is not a claim that no transfer occurs. The manifest's `none`
declaration concerns the classified personal and telemetry data this bounded
numeric rendering contract does not collect. It does not conceal or replace the
local-transfer disclosure above. The package does not read or forward website
content, browsing activity, identifiers, authentication information or analytics.
The AMO reviewer notes explain this narrow contract; this declaration is not a
claim that Mozilla has already accepted the new version or its classification.

**Save PNG** writes the verified displayed frame. **Save render evidence**
writes a local JSON file containing the selected geometry, camera, raw pixel
bytes, request/response, hashes and build provenance. Inspect that file before
sharing it: a user-selected model is included. The add-on does not upload it.

## Browser diagnostics

Checks run only after the user selects **Run graphics checks**. They read the
graphics API information Firefox makes available, compile and execute packaged
shaders, inspect API errors, and read a small test image. Results remain in
memory in the diagnostics tab. Closing that tab discards the in-memory report.

**Save results as JSON** creates a local file chosen through Firefox's normal
download behavior. It includes available graphics vendor/renderer or adapter
information, feature/limit values, errors, pixel counts, hashes, and the raw
test-image bytes. The add-on does not upload that file. The user decides
whether to keep or share it.

The source repository, issue tracker, and project website links open those
external pages only when selected. Normal browser requests and the destination
sites' own privacy practices apply to those pages. The add-on does not append
the diagnostic report to the links.

Author: Thomas Markgraf (pseudonym: OuroborosCollective).

Public support: <https://github.com/OuroborosCollective/ARE-SOFTWAREGPU-ENGINE/issues>
