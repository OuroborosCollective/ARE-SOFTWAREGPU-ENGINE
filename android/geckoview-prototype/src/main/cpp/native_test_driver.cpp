// Test-only host driver. Compiles the same helper used by the real JNI adapter.
// OuroborosCollective. Repository license applies.
#include "triangle_scene.hpp"

#include <iostream>
#include <string>
#if defined(_WIN32)
#include <fcntl.h>
#include <io.h>
#endif

namespace {

bool same(const are::gecko::Frame& a, const are::gecko::Frame& b) {
    return a.rgba == b.rgba && a.depth == b.depth && a.counts == b.counts;
}

are::gecko::Frame sentinel() {
    are::gecko::Frame frame{};
    frame.rgba.fill(0x5a);
    frame.depth.fill(-7.0f);
    frame.counts.fill(12345);
    return frame;
}

class EnvironmentRestore {
    fenv_t original_{};
#if defined(__SSE__)
    unsigned csr_ = _mm_getcsr();
#elif defined(__aarch64__)
    std::uint64_t fpcr_{};
#endif
public:
    EnvironmentRestore() {
        if (std::fegetenv(&original_) != 0) throw std::runtime_error("Cannot read the native FP environment");
#if defined(__aarch64__)
        __asm__ __volatile__("mrs %0, fpcr" : "=r"(fpcr_));
#endif
    }
    ~EnvironmentRestore() {
        std::fesetenv(&original_);
#if defined(__SSE__)
        _mm_setcsr(csr_);
#elif defined(__aarch64__)
        __asm__ __volatile__("msr fpcr, %0" : : "r"(fpcr_));
#endif
    }
};

void change_environment(const std::string& mode) {
    if (mode == "flush-to-zero") {
#if defined(__SSE__)
        _mm_setcsr(_mm_getcsr() | (1u << 15));
#elif defined(__aarch64__)
        std::uint64_t fpcr;
        __asm__ __volatile__("mrs %0, fpcr" : "=r"(fpcr));
        fpcr |= std::uint64_t{1} << 24;
        __asm__ __volatile__("msr fpcr, %0" : : "r"(fpcr));
#else
        throw std::runtime_error("The real FTZ test requires SSE or ARM64");
#endif
        return;
    }
    const int rounding = mode == "round-down" ? FE_DOWNWARD :
                         mode == "round-up" ? FE_UPWARD :
                         mode == "round-zero" ? FE_TOWARDZERO : -1;
    if (rounding == -1 || std::fesetround(rounding) != 0)
        throw std::runtime_error("Unknown or unavailable FP test mode");
}

void emit(const are::gecko::Frame& frame) {
#if defined(_WIN32)
    if (_setmode(_fileno(stdout), _O_BINARY) == -1)
        throw std::runtime_error("Cannot use binary stdout");
#endif
    std::cout.write(reinterpret_cast<const char*>(frame.rgba.data()), frame.rgba.size());
    std::cout.write(reinterpret_cast<const char*>(frame.depth.data()), frame.depth.size() * sizeof(float));
    if (!std::cout) throw std::runtime_error("Native frame output failed");
    std::cerr << "{\"status\":0,\"counts\":[" << frame.counts[0] << ','
              << frame.counts[1] << ',' << frame.counts[2] << "]}\n";
}

} // namespace

int main(int argc, char** argv) {
    try {
        if (argc != 2) throw std::runtime_error("Expected one native test mode");
        const std::string mode = argv[1];
        auto frame = sentinel();
        if (mode == "render" || mode == "replay") {
            if (are::gecko::render_triangle(frame) != are::raster::ok)
                throw std::runtime_error("Real native raster draw failed");
            if (mode == "replay") {
                const auto reference = frame;
                for (int replay = 0; replay < 3; ++replay) {
                    frame = sentinel();
                    if (are::gecko::render_triangle(frame) != are::raster::ok || !same(reference, frame))
                        throw std::runtime_error("Native replay differs in color, depth or counters");
                }
            }
            emit(frame);
            return 0;
        }
        const auto before = frame;
        int status;
        {
            EnvironmentRestore restore;
            change_environment(mode);
            status = are::gecko::render_triangle(frame);
            if (status != are::raster::environment || !same(before, frame))
                throw std::runtime_error("FP rejection changed caller output or accepted invalid environment");
        }
        // The saved environment must allow the next real render to recover.
        if (are::gecko::render_triangle(frame) != are::raster::ok)
            throw std::runtime_error("Native render did not recover after FP environment restore");
        std::cout << "{\"rejected\":true,\"unchanged\":true,\"nativeStatus\":"
                  << status << ",\"recovered\":true}\n";
        return 0;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
