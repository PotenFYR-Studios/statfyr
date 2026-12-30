#!/usr/bin/env bash
set -euo pipefail

version="${1:-$(sed -n 's/^version=//p' gradle.properties)}"
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+([-+][a-zA-Z0-9.+-]+)?$ ]] || exit 1
bash ./gradlew --no-daemon clean build --continue "-Pversion=$version"

cd build/libs
for suffix in -bukkit -mod -sources; do
  jar="Statfyr-$version$suffix.jar"
  test -s "$jar"
  sha256sum "$jar" > "$jar.sha256"
  sha256sum --check "$jar.sha256"
done
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "version=$version" >> "$GITHUB_OUTPUT"
fi
