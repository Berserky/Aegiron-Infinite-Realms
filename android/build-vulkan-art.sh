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
# Locate the header-only host package explicitly in the cross build.
spirv_config=""
while IFS= read -r path; do
  case "${path,,}" in
    */spirv-headersconfig.cmake|*/spirv-headers-config.cmake)
      if test -f "$path"; then spirv_config="$path"; break; fi ;;
  esac
done < <(dpkg -L spirv-headers)
test -n "$spirv_config" || { echo 'SPIRV-Headers CMake config missing'; exit 1; }
spirv_dir="$(dirname "$spirv_config")"
echo "SPIRV-Headers package: $spirv_dir"
glslc="$(command -v glslc)"
glslang="$(command -v glslangValidator)"
test -f "$sys/usr/lib/aarch64-linux-android/28/libvulkan.so"
cmake -S "$src" -B "$build" -G Ninja \
 -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" \
 -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DANDROID_STL=c++_static \
 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DCMAKE_BUILD_TYPE=Release \
 -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF \
 -DSD_BUILD_PCH=OFF -DSD_VULKAN=ON -DGGML_VULKAN=ON -DSD_OPENCL=OFF -DSD_BUILD_SHARED_LIBS=OFF \
 -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CPU_ARM_ARCH=armv8-a \
 -DVulkan_INCLUDE_DIR="$headers" -DVulkan_LIBRARY="$sys/usr/lib/aarch64-linux-android/28/libvulkan.so" \
 -DVulkan_GLSLC_EXECUTABLE="$glslc" -DVulkan_GLSLANG_VALIDATOR_EXECUTABLE="$glslang" \
 -DSPIRV-Headers_DIR="$spirv_dir" -DGGML_VULKAN_SPIRV_INCLUDE_DIR="$headers" \
 -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH
# SD_VULKAN is the upstream option; GGML_VULKAN may be a normal variable
# or a cache entry of a different type. Verify the actual generated build graph.
echo "Vulkan configuration cache:"
grep -E '^(SD_VULKAN|GGML_VULKAN):' "$build/CMakeCache.txt" || true
grep -E '^SD_VULKAN:[^=]+=(ON|TRUE|1)$' "$build/CMakeCache.txt" || { echo 'SD_VULKAN is not enabled'; exit 1; }
ninja -C "$build" -t targets all > "$build/aegiron-targets.txt"
grep -E 'ggml-vulkan[^:]*:' "$build/aegiron-targets.txt" > "$build/aegiron-vulkan-targets.txt" || { echo 'Vulkan target missing from Ninja build graph'; exit 1; }
head -n 8 "$build/aegiron-vulkan-targets.txt"
echo 'PASS: Vulkan option and generated target verified'
cmake --build "$build" --target sd-cli --parallel 2
binary="$build/bin/sd-cli"
readelf="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf"
test -s "$binary"
"$readelf" -h "$binary" | grep -E 'AArch64'
"$readelf" -l "$binary" | grep '/system/bin/linker64'
"$readelf" -d "$binary" > "$build/aegiron-vulkan-deps.txt"
# Prove that the actual linked binary contains the Vulkan backend, not just
# a Vulkan-enabled CMake option. Accept static/dynamic loader implementation.
"$readelf" -Ws "$binary" > "$build/aegiron-vulkan-symbols.txt"
grep -E 'ggml_backend_vk_(reg|init|device_count|buffer_type)' "$build/aegiron-vulkan-symbols.txt" > "$build/aegiron-vulkan-backend.txt" || { echo 'Vulkan backend symbols missing from sd-cli'; exit 1; }
head -n 8 "$build/aegiron-vulkan-backend.txt"
grep -F 'libvulkan.so' "$build/aegiron-vulkan-deps.txt" || echo 'Vulkan loader is not a direct dependency; backend symbols verified'
echo 'PASS: ARM64 executable contains Vulkan backend'
if grep NEEDED "$build/aegiron-vulkan-deps.txt" | grep -E 'lib(ggml|stable-diffusion|c\+\+_shared)'; then exit 1; fi
dest="$root/android/app/src/main/jniLibs/arm64-v8a"
mkdir -p "$dest"
cp "$binary" "$dest/libaegiron_sd_vk.so"
