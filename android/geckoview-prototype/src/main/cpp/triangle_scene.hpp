// OuroborosCollective. Repository license applies.
#pragma once

#include "native/raster/core.hpp"

namespace are::gecko {

inline constexpr int width = 64;
inline constexpr int height = 64;
inline constexpr std::size_t pixels = width * height;

struct Frame {
    std::array<std::uint8_t, pixels * 4> rgba;
    std::array<float, pixels> depth;
    std::array<std::uint64_t, 3> counts;
};

// A fixed input to the existing ARE raster, not another raster implementation.
// The independent x+y<63 pixel oracle belongs to tests and browser readback.
inline constexpr std::array<double, are::raster::stride> triangle = {
    0, 0, 0,  0, 64, 0,  64, 0, 0,
    1, 1, 1,  1.0 / 4096.0,
    1, 0, 0,  1, 0, 0,  1, 0, 0,
    0
};

inline bool arm_flush_to_zero() {
#if defined(__aarch64__)
    // The common core checks SSE FTZ/DAZ and rounding. ARM64's FPCR needs
    // its own FZ/FZ16 admission check; never alter the caller's environment.
    std::uint64_t fpcr;
    __asm__ __volatile__("mrs %0, fpcr" : "=r"(fpcr));
    return (fpcr & ((std::uint64_t{1} << 24) | (std::uint64_t{1} << 19))) != 0;
#else
    return false;
#endif
}

// Publish a complete fresh frame only after a successful real native draw.
// Environment rejection leaves every caller-owned byte/counter unchanged.
inline int render_triangle(Frame& output) {
    if (arm_flush_to_zero()) return are::raster::environment;
    Frame staging{};
    for (std::size_t pixel = 0; pixel < pixels; ++pixel)
        staging.rgba[pixel * 4 + 3] = 255;
    staging.depth.fill(1.0f);
    const int status = are::raster::draw(
        triangle.data(), triangle.size(), 1, width, height,
        staging.rgba.data(), staging.rgba.size(),
        staging.depth.data(), staging.depth.size(),
        staging.counts.data(), staging.counts.size());
    if (status == are::raster::ok) output = staging;
    return status;
}

} // namespace are::gecko
