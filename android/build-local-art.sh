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
 -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DANDROID_STL=c++_static \
 -DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON -DCMAKE_BUILD_TYPE=Release \
 -DSD_BUILD_EXAMPLES=ON -DSD_OPENSSL=OFF -DSD_WEBP=OFF -DSD_WEBM=OFF \
 -DSD_BUILD_PCH=OFF -DSD_VULKAN=OFF -DSD_OPENCL=OFF -DSD_BUILD_SHARED_LIBS=OFF \
 -DGGML_NATIVE=OFF -DGGML_OPENMP=OFF -DGGML_CPU_ARM_ARCH=armv8-a
# Fail immediately if the selected NDK target lacks the API used by FFmpeg subprocess helpers.
cat > "$RUNNER_TEMP/aegiron-spawn-check.cpp" <<'CPP'
#include <spawn.h>
int main() {
  posix_spawn_file_actions_t a;
  if (posix_spawn_file_actions_init(&a)) return 1;
  posix_spawn_file_actions_adddup2(&a, 0, 1);
  posix_spawn_file_actions_destroy(&a);
  return 0;
}
CPP
"$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/aarch64-linux-android28-clang++" "$RUNNER_TEMP/aegiron-spawn-check.cpp" -o "$RUNNER_TEMP/aegiron-spawn-check"
# Build the previously failing translation unit before the complete engine.
cmake --build "$build" --target CMakeFiles/stable-diffusion.dir/src/dgl/ops/ffmpeg_process.cpp.o --parallel 2
cmake --build "$build" --target sd-cli --parallel 2
dest="$root/android/app/src/main/jniLibs/arm64-v8a"
mkdir -p "$dest"
cp "$build/bin/sd-cli" "$dest/libaegiron_sd.so"
"$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf" -h "$dest/libaegiron_sd.so" | grep -E 'AArch64'
readelf="$ndk/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-readelf"
"$readelf" -h "$dest/libaegiron_sd.so" | grep -E 'Type:.*DYN'
"$readelf" -l "$dest/libaegiron_sd.so" | grep '/system/bin/linker64'
"$readelf" -d "$dest/libaegiron_sd.so" | grep NEEDED || true
# Standalone CLI must not require unbundled ggml/stable-diffusion libraries.
if "$readelf" -d "$dest/libaegiron_sd.so" | grep NEEDED | grep -E 'lib(ggml|stable-diffusion|c\+\+_shared)'; then
  echo "Unexpected private dynamic dependency"; exit 1
fi
mkdir -p "$root/windows/web/licenses"
cp "$src/LICENSE" "$root/windows/web/licenses/stable-diffusion.cpp.txt"
