import { BridgeState, bridgeError, exactKeys, isExtensionSender } from "./protocol.mjs";

const pageUrl = browser.runtime.getURL("diagnostics.html");
let active = null;

function notifyFailure() {
  // The page may already be closed. This notification makes no success claim.
  browser.runtime.sendMessage({ kind: "native-result", payload: bridgeError() }).catch(() => {});
}

function fail(context) {
  if (active !== context || context.failed) return;
  context.failed = true;
  try {
    context.port.postMessage(bridgeError());
  } catch {
    // A disconnected port cannot receive a failure acknowledgement.
  }
  notifyFailure();
}

async function receive(context, message) {
  if (active !== context || context.failed) return;
  if (message?.kind === "render-command") {
    context.port.postMessage(context.state.command(message));
    return;
  }
  const payload = context.state.result(message);
  const acknowledgement = await browser.runtime.sendMessage({ kind: "native-result", payload });
  if (active !== context || context.failed) return;
  context.port.postMessage(context.state.acknowledge(acknowledgement));
}

function connectForPage() {
  // The extension can outlive its Android Activity. A new page needs a fresh port.
  const previous = active;
  active = null;
  if (previous !== null) {
    try { previous.port.disconnect(); } catch { /* Already disconnected. */ }
  }
  const port = browser.runtime.connectNative("are_renderer");
  const context = { port, state: new BridgeState(), failed: false };
  active = context;
  port.onMessage.addListener(message => {
    receive(context, message).catch(() => fail(context));
  });
  port.onDisconnect.addListener(() => {
    if (active !== context) return;
    active = null;
    notifyFailure();
  });
  port.postMessage({ schema: "are.geckoview-bridge.v1", kind: "ready" });
}

browser.runtime.onMessage.addListener((message, sender) => {
  if (!isExtensionSender(sender, browser.runtime.id, pageUrl) || message?.kind !== "page-ready") return undefined;
  try {
    exactKeys(message, ["kind"]);
    connectForPage();
    return Promise.resolve(null);
  } catch (error) {
    if (active !== null) fail(active);
    return Promise.reject(error);
  }
});
