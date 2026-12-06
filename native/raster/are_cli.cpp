// OuroborosCollective. Repository license applies.
// Headless stdin/stdout bridge for are::raster::draw (native C++17 rasterizer).
#include "core.hpp"
#include <cstdint>
#include <cstdio>
#include <vector>

#if defined(_WIN32)
#include <fcntl.h>
#include <io.h>
#endif

namespace {
template <typename T>
bool read_exact(std::FILE* f, T* dst, std::size_t count) {
    if (count == 0) return true;
    return std::fread(dst, sizeof(T), count, f) == count;
}

template <typename T>
bool write_exact(std::FILE* f, const T* src, std::size_t count) {
    if (count == 0) return true;
    return std::fwrite(src, sizeof(T), count, f) == count;
}
} // namespace

int main() {
#if defined(_WIN32)
    _setmode(_fileno(stdin), _O_BINARY);
    _setmode(_fileno(stdout), _O_BINARY);
#endif
    std::int32_t dims[2] = {0, 0};
    std::uint64_t count = 0;
    if (!read_exact(stdin, dims, 2) || !read_exact(stdin, &count, 1)) {
        return 2;
    }
    const int width = dims[0];
    const int height = dims[1];
    if (width < 1 || height < 1 || width > 4096 || height > 4096 ||
        std::uint64_t(width) * height > 4194304 || count > are::raster::max_triangles) {
        return 3;
    }

    const std::size_t pixels = static_cast<std::size_t>(width) * static_cast<std::size_t>(height);
    const std::size_t cells = static_cast<std::size_t>(count) * are::raster::stride;

    std::vector<double> packed(cells);
    std::vector<std::uint8_t> rgba(pixels * 4);
    std::vector<float> depth(pixels);
    if (!read_exact(stdin, packed.data(), cells) ||
        !read_exact(stdin, rgba.data(), pixels * 4) ||
        !read_exact(stdin, depth.data(), pixels)) {
        return 4;
    }

    std::uint64_t counts[3] = {0, 0, 0};
    const int status = are::raster::draw(
        packed.data(), cells, static_cast<std::size_t>(count),
        width, height,
        rgba.data(), rgba.size(),
        depth.data(), depth.size(),
        counts, 3
    );

    const std::int32_t out_status = static_cast<std::int32_t>(status);
    if (!write_exact(stdout, &out_status, 1) ||
        !write_exact(stdout, counts, 3) ||
        !write_exact(stdout, rgba.data(), rgba.size()) ||
        !write_exact(stdout, depth.data(), depth.size())) {
        return 5;
    }
    std::fflush(stdout);
    return 0;
}
