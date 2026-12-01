package de.arelorian.softwaregpu.gecko;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import org.mozilla.geckoview.AllowOrDeny;
import org.mozilla.geckoview.GeckoResult;
import org.mozilla.geckoview.GeckoRuntime;
import org.mozilla.geckoview.GeckoRuntimeSettings;
import org.mozilla.geckoview.GeckoSession;
import org.mozilla.geckoview.GeckoView;
import org.mozilla.geckoview.WebExtension;
import org.mozilla.geckoview.WebExtensionController;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Iterator;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Diagnostic host, not a browser GPU backend. The sole admitted draw is performed by ARE's
 * existing C++ rasterizer. Browser and canvas acknowledgements precede publication of evidence.
 */
public final class MainActivity extends Activity {
    private static final String TAG = "AREGecko";
    private static final String EXTENSION_ID = "are-gecko-prototype@ouroboroscollective.org";
    private static final String NATIVE_APP = "are_renderer";
    private static final String BRIDGE_SCHEMA = "are.geckoview-bridge.v1";
    private static final String SCENE = "triangle64-v1";
    private static final String GECKOVIEW_VERSION = "161.0.20261118180411";
    private static final int MAX_REQUESTS = 32;
    private static final Object EVIDENCE_LOCK = new Object();
    // One GeckoRuntime per Android process. It is not simulation state.
    private static GeckoRuntime runtime;

    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService worker = Executors.newSingleThreadExecutor(
            runnable -> new Thread(runnable, "are-native-diagnostic"));
    private GeckoSession session;
    private WebExtension extension;
    private WebExtension.Port port;
    private String pageUrl;
    private String backgroundUrl;
    private JSONObject identity;
    private TextView status;
    private Button renderButton;
    private Button rejectButton;
    private Button restartButton;
    private volatile boolean destroyed;
    private boolean broken;
    private boolean pageReady;
    private int sequence;
    private int nativeInvocations;
    private Pending pending;

    private enum Phase { REQUEST, RENDERING, FRAME_ACK, REJECTION_ACK, PERSISTING }

    private static final class Pending {
        final String id;
        final String scene;
        final WebExtension.Port port;
        Phase phase = Phase.REQUEST;
        byte[] rgba;
        JSONObject receipt;
        Runnable timeout;

        Pending(String id, String scene, WebExtension.Port port) {
            this.id = id;
            this.scene = scene;
            this.port = port;
        }
    }

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        buildUi();
        try {
            identity = readIdentity();
            clearPreviousReceipts();
            if (runtime == null) {
                runtime = GeckoRuntime.create(getApplicationContext(),
                        new GeckoRuntimeSettings.Builder()
                                .remoteDebuggingEnabled(false).build());
            }
            session = new GeckoSession();
            session.setNavigationDelegate(new GeckoSession.NavigationDelegate() {
                @Override public GeckoResult<AllowOrDeny> onLoadRequest(
                        GeckoSession current, LoadRequest request) {
                    return pageUrl != null && pageUrl.equals(request.uri)
                            ? GeckoResult.allow() : GeckoResult.deny();
                }

                @Override public GeckoResult<AllowOrDeny> onSubframeLoadRequest(
                        GeckoSession current, LoadRequest request) {
                    return GeckoResult.deny();
                }

                @Override public GeckoResult<GeckoSession> onNewSession(
                        GeckoSession current, String uri) {
                    return null; // The API explicitly treats null here as refusing a new window.
                }
            });
            session.setContentDelegate(new GeckoSession.ContentDelegate() {
                @Override public void onCrash(GeckoSession current) {
                    fail("GECKO_CRASH", null);
                }

                @Override public void onKill(GeckoSession current) {
                    fail("GECKO_PROCESS_KILLED", null);
                }
            });
            session.open(runtime);
            GeckoView geckoView = findViewById(1001);
            geckoView.setSession(session);
            runtime.getWebExtensionController().setAddonManagerDelegate(
                    new WebExtensionController.AddonManagerDelegate() {
                        @Override public void onReady(WebExtension ready) {
                            extensionReady(ready);
                        }
                    });
            runtime.getWebExtensionController().ensureBuiltIn(
                    "resource://android/assets/extension/", EXTENSION_ID).accept(
                            this::extensionReady, error -> fail("EXTENSION_INSTALL_FAILED", error));
            ui.postDelayed(() -> {
                if (!destroyed && !broken && !pageReady) fail("BRIDGE_START_TIMEOUT", null);
            }, 90_000);
        } catch (Exception | LinkageError error) {
            fail("INITIALIZATION_FAILED", error);
        }
    }

    private void buildUi() {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.rgb(13, 20, 29));
        int padding = Math.round(12 * getResources().getDisplayMetrics().density);
        root.setPadding(padding, padding, padding, padding);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(padding + insets.getSystemWindowInsetLeft(),
                    padding + insets.getSystemWindowInsetTop(),
                    padding + insets.getSystemWindowInsetRight(),
                    padding + insets.getSystemWindowInsetBottom());
            return insets;
        });
        status = new TextView(this);
        status.setText("GeckoView startet …");
        status.setTextColor(Color.WHITE);
        status.setTextSize(16);
        status.setId(R.id.bridge_status);
        status.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        root.addView(status);
        LinearLayout buttons = new LinearLayout(this);
        renderButton = new Button(this);
        renderButton.setText("Szene rendern");
        renderButton.setContentDescription("ARE Render fixed scene");
        renderButton.setOnClickListener(view -> startRequest(false));
        rejectButton = new Button(this);
        rejectButton.setText("Abweisung prüfen");
        rejectButton.setContentDescription("ARE Check rejection");
        rejectButton.setOnClickListener(view -> startRequest(true));
        buttons.addView(renderButton, new LinearLayout.LayoutParams(0, -2, 1));
        buttons.addView(rejectButton, new LinearLayout.LayoutParams(0, -2, 1));
        root.addView(buttons);
        restartButton = new Button(this);
        restartButton.setText("Diagnose neu starten");
        restartButton.setContentDescription("ARE Restart diagnostic");
        restartButton.setOnClickListener(view -> {
            if (!destroyed && pending == null && (broken || pageReady)) recreate();
        });
        root.addView(restartButton, new LinearLayout.LayoutParams(-1, -2));
        GeckoView geckoView = new GeckoView(this);
        geckoView.setId(1001);
        root.addView(geckoView, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(root);
        root.requestApplyInsets();
        updateButtons();
    }

    private void extensionReady(WebExtension ready) {
        if (destroyed || broken || ready == null || !EXTENSION_ID.equals(ready.id)) return;
        extension = ready;
        // Metadata may only become complete in AddonManagerDelegate.onReady.
        if (ready.metaData == null || ready.metaData.optionsPageUrl == null
                || ready.metaData.optionsPageUrl.isEmpty()) return;
        String url = ready.metaData.optionsPageUrl;
        Uri parsed = Uri.parse(url);
        if (!"moz-extension".equals(parsed.getScheme()) || parsed.getHost() == null
                || !"/diagnostics.html".equals(parsed.getPath())
                || parsed.getQuery() != null || parsed.getFragment() != null
                || parsed.getUserInfo() != null || parsed.getPort() != -1) {
            fail("INVALID_EXTENSION_ORIGIN", null);
            return;
        }
        if (pageUrl != null && !pageUrl.equals(url)) {
            fail("EXTENSION_ORIGIN_CHANGED", null);
            return;
        }
        boolean firstReady = pageUrl == null;
        // setMessageDelegate synchronously releases queued connections in GeckoView.
        // The exact sender origin must therefore exist before registering it.
        pageUrl = url;
        backgroundUrl = parsed.buildUpon().path("/background.html").build().toString();
        ready.setMessageDelegate(new WebExtension.MessageDelegate() {
            @Override public void onConnect(WebExtension.Port incoming) {
                acceptPort(incoming);
            }
        }, NATIVE_APP);
        if (firstReady) session.loadUri(pageUrl);
    }

    private void acceptPort(WebExtension.Port incoming) {
        WebExtension.MessageSender sender = incoming.sender;
        if (destroyed || broken || port != null || !NATIVE_APP.equals(incoming.name)
                || sender == null || sender.webExtension == null
                || !EXTENSION_ID.equals(sender.webExtension.id) || sender.session != null
                || sender.environmentType != WebExtension.MessageSender.ENV_TYPE_EXTENSION
                || backgroundUrl == null || !backgroundUrl.equals(sender.url)) {
            incoming.disconnect();
            return;
        }
        port = incoming;
        port.setDelegate(new WebExtension.PortDelegate() {
            @Override public void onPortMessage(Object message, WebExtension.Port source) {
                if (destroyed || broken || source != port) return;
                try {
                    receive(message);
                } catch (Exception error) {
                    fail("BRIDGE_PROTOCOL_REJECTED", error);
                }
            }

            @Override public void onDisconnect(WebExtension.Port source) {
                if (source == port) {
                    port = null;
                    pageReady = false;
                    if (!destroyed) fail("BRIDGE_DISCONNECTED", null);
                }
            }
        });
    }

    private void receive(Object message) throws Exception {
        if (!(message instanceof JSONObject)) throw new JSONException("Object required");
        JSONObject value = (JSONObject) message;
        requireEqual(value, "schema", BRIDGE_SCHEMA);
        String kind = string(value, "kind", 24);
        if ("ready".equals(kind)) {
            keys(value, "schema", "kind");
            if (pageReady || pending != null) throw new JSONException("Duplicate ready");
            pageReady = true;
            status.setText("Bereit");
            updateButtons();
            return;
        }
        if ("bridge-error".equals(kind)) {
            keys(value, "schema", "kind", "error");
            requireEqual(value, "error", "BROWSER_VERIFICATION_FAILED");
            fail("BROWSER_VERIFICATION_FAILED", null);
            return;
        }
        Pending current = pending;
        if (current == null || current.port != port) throw new JSONException("No live request");
        requireEqual(value, "request_id", current.id);
        switch (kind) {
            case "render":
                keys(value, "schema", "kind", "request_id", "scene");
                requirePhase(current, Phase.REQUEST);
                requireEqual(value, "scene", current.scene);
                if (!SCENE.equals(current.scene)) {
                    current.phase = Phase.REJECTION_ACK;
                    current.receipt = new JSONObject()
                            .put("schema", "are.geckoview-rejection.v1")
                            .put("request_id", current.id).put("error", "UNSUPPORTED_SCENE")
                            .put("source_sha", identity.getString("source_sha"))
                            .put("native_invocations", nativeInvocations);
                    port.postMessage(new JSONObject()
                            .put("schema", BRIDGE_SCHEMA).put("kind", "rejected")
                            .put("request_id", current.id).put("error", "UNSUPPORTED_SCENE")
                            .put("source_sha", identity.getString("source_sha"))
                            .put("native_invocations", nativeInvocations));
                } else {
                    current.phase = Phase.RENDERING;
                    final int invocation = ++nativeInvocations;
                    worker.execute(() -> render(current, invocation));
                }
                break;
            case "frame-ack":
                keys(value, "schema", "kind", "request_id",
                        "browser_rgba_sha256", "canvas_rgba_sha256");
                requirePhase(current, Phase.FRAME_ACK);
                String expected = current.receipt.getString("rgba_sha256");
                requireEqual(value, "browser_rgba_sha256", expected);
                requireEqual(value, "canvas_rgba_sha256", expected);
                current.receipt.put("browser_rgba_sha256", expected)
                        .put("canvas_rgba_sha256", expected).put("bridge_acknowledged", true);
                persist(current, "Bild geprüft");
                break;
            case "rejection-ack":
                keys(value, "schema", "kind", "request_id", "error");
                requirePhase(current, Phase.REJECTION_ACK);
                requireEqual(value, "error", "UNSUPPORTED_SCENE");
                if (nativeInvocations != current.receipt.getInt("native_invocations")) {
                    throw new JSONException("Unexpected native invocation");
                }
                current.receipt.put("bridge_acknowledged", true);
                persist(current, "Auftrag abgewiesen");
                break;
            default:
                throw new JSONException("Unknown message kind");
        }
    }

    private void startRequest(boolean reject) {
        if (broken || destroyed || !pageReady || port == null || pending != null
                || sequence >= MAX_REQUESTS) return;
        String id = (reject ? "reject-" : "render-") + (++sequence);
        Pending current = new Pending(id, reject ? "unsupported-scene" : SCENE, port);
        pending = current;
        status.setText(reject ? "Abweisung wird geprüft …" : "Native Szene wird berechnet …");
        updateButtons();
        current.timeout = () -> {
            if (live(current) && current.phase != Phase.PERSISTING) fail("REQUEST_TIMEOUT", null);
        };
        ui.postDelayed(current.timeout, 30_000);
        try {
            port.postMessage(new JSONObject().put("schema", BRIDGE_SCHEMA)
                    .put("kind", "render-command").put("request_id", id)
                    .put("scene", current.scene));
        } catch (JSONException error) {
            fail("REQUEST_ENCODING_FAILED", error);
        }
    }

    private void render(Pending current, int invocation) {
        try {
            if (Looper.myLooper() == Looper.getMainLooper()) {
                throw new IllegalStateException("Native render on UI thread");
            }
            String abi = NativeRenderer.nativeAbi();
            if (!"arm64-v8a".equals(abi) && !"x86_64".equals(abi)) {
                throw new IllegalStateException("Unsupported native ABI");
            }
            long[] counts = new long[3];
            // These clocks measure the JNI draw; their values never enter the scene or core.
            long started = SystemClock.elapsedRealtimeNanos();
            byte[] rgba = NativeRenderer.renderTriangle(counts);
            long elapsed = SystemClock.elapsedRealtimeNanos() - started;
            if (rgba == null || rgba.length != 64 * 64 * 4 || elapsed <= 0
                    || !Arrays.equals(counts, new long[] {4096, 2016, 2016})) {
                throw new IllegalStateException("Native output contract violated");
            }
            int red = 0;
            for (int offset = 0; offset < rgba.length; offset += 4) {
                if ((rgba[offset] & 255) == 255 && rgba[offset + 1] == 0
                        && rgba[offset + 2] == 0 && (rgba[offset + 3] & 255) == 255) red++;
            }
            if (red != 2016) throw new IllegalStateException("Unexpected coverage");
            JSONObject receipt = new JSONObject()
                    .put("schema", "are.geckoview-render.v1")
                    .put("request_id", current.id).put("scene", SCENE)
                    .put("source_sha", identity.getString("source_sha"))
                    .put("native_source_sha256", identity.getString("native_source_sha256"))
                    .put("geckoview_version", GECKOVIEW_VERSION)
                    .put("width", 64).put("height", 64).put("rgba_bytes", rgba.length)
                    .put("rgba_sha256", sha256(rgba)).put("red_pixels", red)
                    .put("render_on_ui_thread", false).put("native_abi", abi)
                    .put("draw_counts", new JSONArray(counts))
                    .put("native_invocations", invocation).put("native_render_ns", elapsed);
            JSONObject frame = new JSONObject(receipt.toString())
                    .put("schema", "are.geckoview-frame.v1").put("kind", "frame")
                    .put("rgba_base64", Base64.encodeToString(rgba, Base64.NO_WRAP));
            ui.post(() -> {
                if (!live(current)) return;
                current.rgba = rgba;
                current.receipt = receipt;
                current.phase = Phase.FRAME_ACK;
                current.port.postMessage(frame);
            });
        } catch (Exception | LinkageError error) {
            ui.post(() -> {
                if (live(current)) fail("NATIVE_RENDER_FAILED", error);
            });
        }
    }

    private void persist(Pending current, String successText) {
        // A validated ACK ends the bridge deadline. Persistence has its own outcome;
        // the old timer must not invalidate a write that is already being committed.
        ui.removeCallbacks(current.timeout);
        current.timeout = null;
        current.phase = Phase.PERSISTING;
        worker.execute(() -> {
            try {
                synchronized (EVIDENCE_LOCK) {
                    if (destroyed) return;
                    if (current.rgba != null) atomicWrite(current.id + ".rgba", current.rgba);
                    // JSON is the commit marker: pixels are closed and synced before it appears.
                    atomicWrite(current.id + ".json",
                            current.receipt.toString().getBytes(StandardCharsets.UTF_8));
                }
                ui.post(() -> {
                    if (!live(current)) return;
                    pending = null;
                    status.setText(successText);
                    updateButtons();
                });
            } catch (IOException error) {
                ui.post(() -> {
                    if (live(current)) fail("EVIDENCE_WRITE_FAILED", error);
                });
            }
        });
    }

    private boolean live(Pending current) {
        return !destroyed && !broken && pending == current && port == current.port;
    }

    private void atomicWrite(String name, byte[] bytes) throws IOException {
        File target = new File(getFilesDir(), name);
        File temporary = new File(getFilesDir(), name + ".tmp");
        try (FileOutputStream output = new FileOutputStream(temporary)) {
            output.write(bytes);
            output.getFD().sync();
        }
        Files.move(temporary.toPath(), target.toPath(),
                StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
    }

    private JSONObject readIdentity() throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (InputStream input = getAssets().open("are-gecko-build.json")) {
            byte[] buffer = new byte[1024];
            int length;
            while ((length = input.read(buffer)) != -1) {
                if (bytes.size() + length > 16_384) throw new IOException("Identity too large");
                bytes.write(buffer, 0, length);
            }
        }
        JSONObject value = new JSONObject(bytes.toString(StandardCharsets.UTF_8.name()));
        keys(value, "schema", "source_sha", "geckoview_version",
                "native_source_sha256", "native_sources");
        requireEqual(value, "schema", "are.geckoview-build.v1");
        requireEqual(value, "geckoview_version", GECKOVIEW_VERSION);
        if (!string(value, "source_sha", 40).matches("[0-9a-f]{40}")
                || !string(value, "native_source_sha256", 64).matches("[0-9a-f]{64}")
                || value.getJSONArray("native_sources").length() != 5) {
            throw new JSONException("Invalid build identity");
        }
        return value;
    }

    private void clearPreviousReceipts() throws IOException {
        // A previous activity's already-running worker must finish publication before
        // this activity clears its evidence. Interrupt alone does not stop file I/O.
        synchronized (EVIDENCE_LOCK) {
            File[] files = getFilesDir().listFiles();
            if (files == null) throw new IOException("Cannot inspect evidence directory");
            for (File file : files) {
                if (file.getName().matches("(?:render|reject)-[0-9]+\\.(?:json|rgba)(?:\\.tmp)?")
                        && !file.delete()) throw new IOException("Cannot clear previous receipt");
            }
        }
    }

    private static void keys(JSONObject value, String... allowed) throws JSONException {
        Set<String> names = new HashSet<>(Arrays.asList(allowed));
        if (value.length() != names.size()) throw new JSONException("Wrong message fields");
        Iterator<String> iterator = value.keys();
        while (iterator.hasNext()) {
            if (!names.contains(iterator.next())) throw new JSONException("Unknown message field");
        }
    }

    private static String string(JSONObject value, String name, int max) throws JSONException {
        Object field = value.opt(name);
        if (!(field instanceof String) || ((String) field).length() > max) {
            throw new JSONException("Invalid string field");
        }
        return (String) field;
    }

    private static void requireEqual(JSONObject value, String name, String expected)
            throws JSONException {
        if (!expected.equals(string(value, name, expected.length()))) {
            throw new JSONException("Unexpected field value");
        }
    }

    private static void requirePhase(Pending current, Phase expected) throws JSONException {
        if (current.phase != expected) throw new JSONException("Unexpected request phase");
    }

    private static String sha256(byte[] bytes) throws Exception {
        byte[] hash = MessageDigest.getInstance("SHA-256").digest(bytes);
        StringBuilder encoded = new StringBuilder(64);
        for (byte item : hash) encoded.append(String.format(java.util.Locale.ROOT, "%02x", item & 255));
        return encoded.toString();
    }

    private void updateButtons() {
        boolean enabled = !destroyed && !broken && pageReady && port != null
                && pending == null && sequence < MAX_REQUESTS;
        renderButton.setEnabled(enabled);
        rejectButton.setEnabled(enabled);
        restartButton.setEnabled(!destroyed && pending == null && (broken || pageReady));
    }

    private void fail(String code, Throwable error) {
        if (destroyed || broken) return; // Keep the first terminal cause visible.
        if (pending != null && pending.timeout != null) ui.removeCallbacks(pending.timeout);
        broken = true;
        pending = null;
        status.setText("Fehler: " + code);
        updateButtons();
        if (error == null) Log.e(TAG, code); else Log.e(TAG, code, error);
    }

    @Override protected void onStart() {
        super.onStart();
        if (session != null && session.isOpen()) session.setActive(true);
    }

    @Override protected void onStop() {
        if (session != null && session.isOpen()) session.setActive(false);
        super.onStop();
    }

    @Override protected void onDestroy() {
        destroyed = true;
        ui.removeCallbacksAndMessages(null);
        if (port != null) port.disconnect();
        if (extension != null) extension.setMessageDelegate(null, NATIVE_APP);
        if (runtime != null) runtime.getWebExtensionController().setAddonManagerDelegate(null);
        if (session != null && session.isOpen()) session.close();
        worker.shutdownNow();
        super.onDestroy();
    }
}
