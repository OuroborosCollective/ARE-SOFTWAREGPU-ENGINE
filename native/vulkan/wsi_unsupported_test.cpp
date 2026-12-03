// Windows has no ARE XCB WSI backend. Every entry must fail closed rather than
// report a surrogate X11/Wayland/SDL success. Built independently in CI.
#include "wsi_xcb.hpp"
#include <cstdint>

int main() {
    std::uint32_t width = 0, height = 0, visual = 0;
    std::uint8_t pixel[4]{};
    if (are_xcb_visual_supported(nullptr, 0) != 0) return 1;
    if (are_xcb_window_status(nullptr, 1, &width, &height, &visual) != ARE_XCB_WINDOW_INVALID)
        return 2;
    if (are_xcb_open_gc(nullptr, 1) != 0) return 3;
    if (are_xcb_present_and_readback(nullptr, 1, 1, pixel, sizeof(pixel), 1, 1,
                                     pixel, sizeof(pixel)) == 0) return 4;
    if (are_xcb_read_window(nullptr, 1, pixel, sizeof(pixel), &width, &height) == 0)
        return 5;
    return 0;
}
