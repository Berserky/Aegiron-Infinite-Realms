#!/usr/bin/env bash
# Prefer cached dependencies; retry only transient repository errors.
set -euo pipefail
log="$(mktemp)"
trap 'rm -f "$log"' EXIT
run_build() {
  gradle -p android --no-daemon --console=plain "$@" assembleRelease 2>&1 | tee "$log"
}
if run_build --offline; then
  echo 'PASS: assembled using cached dependencies'
  exit 0
fi
if ! grep -Eiq '(No cached version|No cached resource|not available for offline mode|not cached.*offline|offline mode.*(not|missing)|No cached listing)' "$log"; then
  echo '::error::Offline build failed for a reason other than missing cached dependencies.'
  exit 1
fi
echo 'Gradle cache incomplete; resolving missing dependencies online.'
for attempt in 1 2; do
  if run_build; then exit 0; fi
  if ! grep -Eiq '(Received status code (429|502|503|504)|Too Many Requests|Read timed out|Connect timed out|Connection reset)' "$log"; then
    echo '::error::Non-transient build failure; no automatic retry.'
    exit 1
  fi
  if [[ "$attempt" == 1 ]]; then
    echo '::warning::Transient dependency repository error; one delayed retry.'
    sleep 60
  fi
done
echo '::error::Dependency repository still unavailable after bounded retry.'
exit 1
