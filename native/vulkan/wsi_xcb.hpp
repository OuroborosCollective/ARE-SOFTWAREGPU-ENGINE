// OuroborosCollective - ARE Vulkan WSI: real XCB surface transport component.
// Compiled ONLY against genuine Vulkan headers and libxcb. No SDL/X11/Wayland
// surrogate path exists: unsupported platforms fail closed with explicit codes.
// The caller's real XCB connection and window are used; no surrogate window is
// ever created and no success is reported for unsupported windows or formats.
#pragma once
#include <cstdint>

#if !defined(ARE_WSI_XCB_SUPPORTED) && defined(__has_include)
#if __has_include(<xcb/xcb.h>)
#define ARE_WSI_XCB_SUPPORTED 1
#endif
#endif

// Window admission status for the narrow ARE WSI profile (depth-24 TrueColor,
// little-endian, viewable). Zero is the only success value everywhere.
enum AreXcbWindowStatus : int {
    ARE_XCB_WINDOW_OK = 0,
    ARE_XCB_WINDOW_INVALID = 1,           // missing arguments or dead connection
    ARE_XCB_WINDOW_LOST = 2,              // window gone or query failed
    ARE_XCB_WINDOW_UNSUPPORTED_FORMAT = 3, // not depth-24 TrueColor 32bpp LE
    ARE_XCB_WINDOW_NOT_VIEWABLE = 4,      // unmapped / invisible / unavailable
    ARE_XCB_WINDOW_EXTENT = 5,            // zero or out-of-profile extent
};

extern "C" {

// 1 only when the visual is a supported depth-24 TrueColor 32bpp LE visual.
int are_xcb_visual_supported(void* connection, std::uint32_t visual);

// Full window admission probe: status code, geometry and visual on success.
int are_xcb_window_status(void* connection, std::uint32_t window,
                          std::uint32_t* width, std::uint32_t* height,
                          std::uint32_t* visual_id);

// Back-compat surface probe used by the ICD driver layer. 0 on success,
// otherwise a non-zero AreXcbWindowStatus-compatible failure code.
int are_xcb_probe_surface(void* connection, std::uint32_t window,
                          std::uint32_t* width, std::uint32_t* height,
                          std::uint32_t* visual_id);

// Real GC for the client-owned window; 0 when the window is not admitted.
std::uint32_t are_xcb_open_gc(void* connection, std::uint32_t window);
void are_xcb_close_gc(void* connection, std::uint32_t gc);

// Present the ARE frame and read the actual window content back.
// 0 = success only after byte-exact readback parity; 3 = extent mismatch
// (stale surface); other codes are transport failures. No value is invented.
int are_xcb_present_and_readback(void* connection, std::uint32_t window,
                                 std::uint32_t gc,
                                 const std::uint8_t* rgba, std::uint64_t length,
                                 std::uint32_t width, std::uint32_t height,
                                 std::uint8_t* observed,
                                 std::uint64_t observed_length);

// Independent X11 window readback without presenting. Returns AreXcbWindowStatus
// and writes raw RGBA bytes (converted from the window's BGRX) to observed.
int are_xcb_read_window(void* connection, std::uint32_t window,
                        std::uint8_t* observed, std::uint64_t observed_length,
                        std::uint32_t* width, std::uint32_t* height);

}  // extern "C"
