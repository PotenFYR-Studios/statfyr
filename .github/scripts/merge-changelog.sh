#!/usr/bin/env bash
# Replace a whole version section in place. Preserve the file preamble and other versions.
set -euo pipefail

existing="${1:?existing file required}"
section="${2:?new section required}"
version="${3:?version required}"
out="${4:?output required}"

if [[ ! -s "$existing" ]]; then
  cp "$section" "$out"
  exit 0
fi

awk -v ver="$version" -v section="$section" '
  function matches() {
    return $1 == "##" && ($2 == ver || $2 == "v" ver)
  }
  function insert_section() {
    while ((getline line < section) > 0) print line
    close(section)
    inserted = 1
  }
  FNR == NR { if (matches()) found = 1; next }
  /^##? / {
    skip = matches()
    if (skip) {
      if (!inserted) insert_section()
      next
    }
    if (!found && !inserted && $1 == "##") insert_section()
    if (inserted && !resumed) {
      print "---\n"
      resumed = 1
    }
  }
  !skip { print }
  END { if (!inserted) insert_section() }
' "$existing" "$existing" > "$out"
