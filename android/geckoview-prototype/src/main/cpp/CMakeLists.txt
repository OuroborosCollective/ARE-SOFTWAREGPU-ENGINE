cmake_minimum_required(VERSION 3.22.1)
project(are_gecko_renderer LANGUAGES CXX)

if(ANDROID AND NOT CMAKE_ANDROID_ARCH_ABI MATCHES "^(arm64-v8a|x86_64)$")
    message(FATAL_ERROR "The native diagnostic prototype admits arm64-v8a and x86_64 only")
endif()

add_library(are_gecko_renderer SHARED native_renderer.cpp)
target_compile_features(are_gecko_renderer PRIVATE cxx_std_17)
set_target_properties(are_gecko_renderer PROPERTIES CXX_EXTENSIONS OFF CXX_STANDARD_REQUIRED ON)
target_include_directories(are_gecko_renderer PRIVATE "${CMAKE_CURRENT_LIST_DIR}/../../../../..")
target_compile_options(are_gecko_renderer PRIVATE
    -fno-fast-math -ffp-contract=off -Wall -Wextra -Werror)
