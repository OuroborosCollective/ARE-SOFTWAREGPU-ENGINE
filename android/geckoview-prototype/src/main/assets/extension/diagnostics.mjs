import {
  BRIDGE_SCHEMA, HEIGHT, WIDTH, bridgeError, exactKeys, isExtensionSender,
  sha256Bytes, validateRejection, verifyFrame,
} from "./protocol.mjs";

const canvas = document.getElementById("frame");
const status = document.getElementById("status");
const placeholder = document.getElementById("placeholder");
const caption = document.getElementById("caption");
const metadata = document.getElementById("metadata");
const backgroundUrl = browser.runtime.getURL("background.html");
let verifying = false;
let verificationEpoch = 0;

function failure() {
  verificationEpoch++;
  status.textContent = "Prüfung fehlgeschlagen. Es wird kein Bild als bestätigt angezeigt.";
  status.dataset.state = "error";
  canvas.hidden = true;
  placeholder.hidden = false;
  placeholder.textContent = "Kein bestätigtes aktuelles Bild.";
  caption.textContent = "Die App meldet den Fehler. Für einen neuen Versuch oben „Diagnose neu starten“ wählen.";
  metadata.textContent = "BROWSER_VERIFICATION_FAILED";
  for (const id of ["request", "invocations", "abi", "red"]) document.getElementById(id).textContent = "—";
  return bridgeError();
}

async function displayResult(payload) {
  if (verifying) return failure();
  verifying = true;
  const epoch = verificationEpoch;
  try {
    if (payload?.kind === "rejected") {
      validateRejection(payload);
      status.textContent = "Unbekannte Szene abgewiesen. Kein zusätzlicher nativer Renderaufruf.";
      status.dataset.state = "verified";
      document.getElementById("request").textContent = payload.request_id;
      document.getElementById("invocations").textContent = String(payload.native_invocations);
      caption.textContent = canvas.hidden ? "Noch kein natives Bild bestätigt." : "Letztes bestätigtes Bild; dieser Auftrag wurde abgewiesen.";
      metadata.textContent = JSON.stringify(payload, null, 2);
      return { schema: BRIDGE_SCHEMA, kind: "rejection-ack", request_id: payload.request_id, error: "UNSUPPORTED_SCENE" };
    }
    status.textContent = "Native Pixel und Browser-Hash werden geprüft …";
    delete status.dataset.state;
    canvas.hidden = true;
    placeholder.hidden = false;
    placeholder.textContent = "Prüfung läuft …";
    const { pixels, digest } = await verifyFrame(payload);
    if (epoch !== verificationEpoch) return bridgeError();
    const context = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
    if (context === null) throw new Error("Canvas unavailable");
    // Only received, verified bytes are projected. No generated replacement pixels.
    context.putImageData(new ImageData(pixels, WIDTH, HEIGHT), 0, 0);
    const canvasDigest = await sha256Bytes(context.getImageData(0, 0, WIDTH, HEIGHT).data);
    if (epoch !== verificationEpoch) return bridgeError();
    if (canvasDigest !== digest) throw new Error("Canvas digest mismatch");
    canvas.hidden = false;
    placeholder.hidden = true;
    status.textContent = "Bild geprüft: alle Pixel und beide Browser-Hashes stimmen überein.";
    status.dataset.state = "verified";
    caption.textContent = "Native Ausgabe · 2.016 rote Pixel · 16.384 geprüfte Bytes";
    document.getElementById("request").textContent = payload.request_id;
    document.getElementById("invocations").textContent = String(payload.native_invocations);
    document.getElementById("abi").textContent = payload.native_abi;
    document.getElementById("red").textContent = String(payload.red_pixels);
    const { rgba_base64, ...details } = payload;
    metadata.textContent = JSON.stringify({ ...details, browser_rgba_sha256: digest, canvas_rgba_sha256: canvasDigest }, null, 2);
    return {
      schema: BRIDGE_SCHEMA, kind: "frame-ack", request_id: payload.request_id,
      browser_rgba_sha256: digest, canvas_rgba_sha256: canvasDigest,
    };
  } catch {
    return failure();
  } finally {
    verifying = false;
  }
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (!isExtensionSender(sender, browser.runtime.id, backgroundUrl) || message?.kind !== "native-result") return undefined;
  try {
    exactKeys(message, ["kind", "payload"]);
    return displayResult(message.payload);
  } catch {
    return Promise.resolve(failure());
  }
});

browser.runtime.sendMessage({ kind: "page-ready" }).catch(() => failure());
