#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
ndk="$ANDROID_HOME/ndk/27.2.12479018"
src="$RUNNER_TEMP/aegiron-sd-src"
build="$RUNNER_TEMP/aegiron-sd-build"
git clone --depth 1 --branch master-1206-baf0da0 --recurse-submodules --shallow-submodules https://github.com/leejet/stable-diffusion.cpp.git "$src"
test "$(git -C "$src" rev-parse --short=7 HEAD)" = baf0da0
cmake -S "$src" -B "$build" -G Ninja \
 -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" \
 -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-26 -DANDROID_STL=c++_static \
 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DCMAKE_BUILD_TYPE=Release \
 -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF \
 -DSD_BUILD_PCH=OFF -DSD_VULKAN=OFF -DSD_OPENCL=OFF -DSD_BUILD_SHARED_LIBS=OFF \
 -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CPU_ARM_ARCH=armv8-a
cmake --build "$build" --target sd-cli --parallel 2
dest="$root/android/app/src/main/jniLibs/arm64-v8a"
mkdir -p "$dest"
cp "$build/bin/sd-cli" "$dest/libaegiron_sd.so"
"$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf" -h "$dest/libaegiron_sd.so" | grep -E 'AArch64'
"$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf" -d "$dest/libaegiron_sd.so" | grep NEEDED || true
mkdir -p "$root/windows/web/licenses"
cp "$src/LICENSE" "$root/windows/web/licenses/stable-diffusion.cpp.txt"
