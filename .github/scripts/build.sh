#!/usr/bin/env bash
set -euo pipefail

version="${1:-$(sed -n 's/^version=//p' gradle.properties)}"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+([-+][a-zA-Z0-9.+-]+)?$ ]] || exit 1
args=(--no-daemon clean build --continue "-Pversion=$version")
if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
  log="$RUNNER_TEMP/statfyr-build.log"
  # Reuse cached loader APIs when available. Never retry a failing test as a network error.
  if [[ -d "$HOME/.gradle/caches/modules-2" ]] && bash ./gradlew "${args[@]}" --offline > "$log" 2>&1; then
    cat "$log"
  else
    if [[ -s "$log" ]] && { grep -q ':test FAILED' "$log" || ! grep -qi 'offline mode' "$log"; }; then
      cat "$log"
      exit 1
    fi
    if ! bash ./gradlew "${args[@]}" 2>&1 | tee "$log"; then
      grep -Eq 'Could not (find|resolve|download|GET|HEAD)' "$log" || exit 1
      if grep -q ':test FAILED' "$log"; then exit 1; fi
      sleep 10
      bash ./gradlew "${args[@]}" --refresh-dependencies
    fi
  fi
else
  bash ./gradlew "${args[@]}"
fi

cd build/libs
for suffix in plugin.jar mod.jar sources.jar website.zip; do
  jar="Statfyr-$version-$suffix"
  test -s "$jar"
  sha256sum "$jar" > "$jar.sha256"
  sha256sum --check "$jar.sha256"
done
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "version=$version" >> "$GITHUB_OUTPUT"
fi
