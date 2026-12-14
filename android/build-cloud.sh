#!/usr/bin/env bash
# Gradle uses its cache normally. Never require a complete offline cache.
set -euo pipefail
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
run_build() {
  AEGIRON_MAVEN_MIRROR="$1" gradle -p android --no-daemon --console=plain assembleRelease 2>&1 | tee "$log"
}
if run_build 0; then
  exit 0
fi
if ! grep -Eiq '(Received status code (429|502|503|504)|Too Many Requests|Read timed out|Connect timed out|Connection reset|Connection refused|UnknownHostException|Temporary failure in name resolution)' "$log"; then
  echo '::error::Non-transient build failure; no automatic retry.'
  exit 1
fi
echo '::warning::Transient repository failure; retrying with the Google Cloud Maven Central mirror.'
sleep 20
if run_build 1; then
  exit 0
fi
echo '::error::Build failed after one bounded repository retry.'
exit 1
