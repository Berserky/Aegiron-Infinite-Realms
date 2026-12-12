#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
ndk="$ANDROID_HOME/ndk/27.2.12479018"
src="$RUNNER_TEMP/aegiron-sd-src"
build="$RUNNER_TEMP/aegiron-sd-vulkan"
sys="$ndk/toolchains/llvm/prebuilt/linux-x86_64/sysroot"
headers="$RUNNER_TEMP/aegiron-vulkan-headers"
mkdir -p "$headers"
cp -r /usr/include/vulkan "$headers/"
cp -r /usr/include/spirv "$headers/"
# SPIRV-Headers is header-only, but Android cross-compilation hides host CMake packages.
# Locate the installed host package explicitly; keep target Vulkan loader in the NDK.
spirv_config="$(dpkg -L spirv-headers | grep -Ei '/(SPIRV-HeadersConfig|spirv-headers-config)\.cmake
cmake -S "$src" -B "$build" -G Ninja \
 -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" \
 -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DANDROID_STL=c++_static \
 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DCMAKE_BUILD_TYPE=Release \
 -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF \
 -DSD_BUILD_PCH=OFF -DSD_VULKAN=ON -DGGML_VULKAN=ON -DSD_OPENCL=OFF -DSD_BUILD_SHARED_LIBS=OFF \
 -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CPU_ARM_ARCH=armv8-a \
 -DVulkan_INCLUDE_DIR="$headers" -DVulkan_LIBRARY="$sys/usr/lib/aarch64-linux-android/28/libvulkan.so" \
 -DVulkan_GLSLC_EXECUTABLE="$(command -v glslc)" \
 -DVulkan_GLSLANG_VALIDATOR_EXECUTABLE="$(command -v glslangValidator)" \
 -DSPIRV-Headers_DIR="$spirv_dir" -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH
cmake --build "$build" --target sd-cli --parallel 2
binary="$build/bin/sd-cli"
readelf="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf"
"$readelf" -h "$binary" | grep -E 'AArch64'
"$readelf" -l "$binary" | grep '/system/bin/linker64'
if "$readelf" -d "$binary" | grep NEEDED | grep -E 'lib(ggml|stable-diffusion|c\+\+_shared)'; then exit 1; fi
test -s "$binary"
"$readelf" -d "$binary" | grep -F 'libvulkan.so'
cp "$binary" "$root/android/app/src/main/jniLibs/arm64-v8a/libaegiron_sd_vk.so"
 | head -n 1 || true)"
test -n "$spirv_config" && test -f "$spirv_config" || { echo "SPIRV-Headers CMake config missing"; exit 1; }
spirv_dir="$(dirname "$spirv_config")"
echo "SPIRV-Headers package: $spirv_dir"
command -v glslc
command -v glslangValidator
cmake -S "$src" -B "$build" -G Ninja \
 -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" \
 -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DANDROID_STL=c++_static \
 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DCMAKE_BUILD_TYPE=Release \
 -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF \
 -DSD_BUILD_PCH=OFF -DSD_VULKAN=ON -DGGML_VULKAN=ON -DSD_OPENCL=OFF -DSD_BUILD_SHARED_LIBS=OFF \
 -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CPU_ARM_ARCH=armv8-a \
 -DVulkan_INCLUDE_DIR="$headers" -DVulkan_LIBRARY="$sys/usr/lib/aarch64-linux-android/28/libvulkan.so" \
 -DVulkan_GLSLC_EXECUTABLE="$(command -v glslc)"
cmake --build "$build" --target sd-cli --parallel 2
binary="$build/bin/sd-cli"
readelf="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf"
"$readelf" -h "$binary" | grep -E 'AArch64'
"$readelf" -l "$binary" | grep '/system/bin/linker64'
if "$readelf" -d "$binary" | grep NEEDED | grep -E 'lib(ggml|stable-diffusion|c\+\+_shared)'; then exit 1; fi
cp "$binary" "$root/android/app/src/main/jniLibs/arm64-v8a/libaegiron_sd_vk.so"
