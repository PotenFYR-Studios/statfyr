#!/usr/bin/env bash
set -euo pipefail

dir="$(mktemp -d)"
trap 'rm -f "$dir"/{old,section,first,second,third}; rmdir "$dir"' EXIT
merge=.github/scripts/merge-changelog.sh
printf '# Changelog\n\n## 1.0.0-BETA\nBeta notes\n\n## 1.0.01\nOther notes\n' > "$dir/old"
printf '## 1.0.0 — today\nFirst build\n\n' > "$dir/section"
bash "$merge" "$dir/old" "$dir/section" 1.0.0 "$dir/first"
printf '## 1.0.0 — today\nSecond build\n\n' > "$dir/section"
bash "$merge" "$dir/first" "$dir/section" 1.0.0 "$dir/second"
bash "$merge" "$dir/second" "$dir/section" 1.0.0 "$dir/third"
cmp "$dir/second" "$dir/third"
[[ "$(head -n1 "$dir/third")" == '# Changelog' ]]
[[ "$(grep -c '^## 1\.0\.0 ' "$dir/third")" == 1 ]]
grep -Fxq 'Second build' "$dir/third"
grep -Fxq 'Beta notes' "$dir/third"
grep -Fxq 'Other notes' "$dir/third"
if grep -Fq 'First build' "$dir/third"; then exit 1; fi
