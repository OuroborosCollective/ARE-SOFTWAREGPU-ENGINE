package de.arelorian.softwaregpu.gecko;

/** Fixed, synchronous JNI boundary; all callers must run outside the Android UI thread. */
final class NativeRenderer {
    static {
        System.loadLibrary("are_gecko_renderer");
    }

    private NativeRenderer() {}

    static native byte[] renderTriangle(long[] counts);
    static native String nativeAbi();
}
