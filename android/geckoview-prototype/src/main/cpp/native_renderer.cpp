// OuroborosCollective. Repository license applies.
#include "triangle_scene.hpp"

#include <cstdio>
#include <jni.h>

namespace {

void reject(JNIEnv* env, const char* type, const char* message) {
    const jclass exception = env->FindClass(type);
    if (exception != nullptr) {
        env->ThrowNew(exception, message);
        env->DeleteLocalRef(exception);
    }
}

} // namespace

extern "C" JNIEXPORT jbyteArray JNICALL
Java_de_arelorian_softwaregpu_gecko_NativeRenderer_renderTriangle(
    JNIEnv* env, jclass, jlongArray counts) {
    if (counts == nullptr || env->GetArrayLength(counts) != 3) {
        reject(env, "java/lang/IllegalArgumentException", "Exactly three native draw counters are required");
        return nullptr;
    }

    are::gecko::Frame frame{};
    const int status = are::gecko::render_triangle(frame);
    if (status != are::raster::ok) {
        char message[64];
        std::snprintf(message, sizeof(message), "ARE_NATIVE_RENDER_REJECTED:%d", status);
        reject(env, "java/lang/IllegalStateException", message);
        return nullptr;
    }

    const jbyteArray result = env->NewByteArray(static_cast<jsize>(frame.rgba.size()));
    if (result == nullptr) return nullptr; // Preserve the JVM's OutOfMemoryError.
    env->SetByteArrayRegion(result, 0, static_cast<jsize>(frame.rgba.size()),
                           reinterpret_cast<const jbyte*>(frame.rgba.data()));
    if (env->ExceptionCheck()) return nullptr;
    const jlong actual_counts[] = {
        static_cast<jlong>(frame.counts[0]),
        static_cast<jlong>(frame.counts[1]),
        static_cast<jlong>(frame.counts[2])
    };
    env->SetLongArrayRegion(counts, 0, 3, actual_counts);
    if (env->ExceptionCheck()) return nullptr;
    return result;
}

extern "C" JNIEXPORT jstring JNICALL
Java_de_arelorian_softwaregpu_gecko_NativeRenderer_nativeAbi(JNIEnv* env, jclass) {
#if defined(__aarch64__)
    return env->NewStringUTF("arm64-v8a");
#elif defined(__x86_64__) || defined(_M_X64)
    return env->NewStringUTF("x86_64");
#else
#error The GeckoView native prototype admits only arm64-v8a and x86_64.
#endif
}
