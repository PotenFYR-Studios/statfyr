#!/usr/bin/env bash
set -euo pipefail

[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+([-+][a-zA-Z0-9.+-]+)?$ ]] || exit 1
tag="v$VERSION"
if [[ "$PRERELEASE" == true || "${VERSION%%+*}" == *-* ]]; then
  echo "Pre-release builds are available as Actions artifacts only."
  exit 0
fi
commit="$(git rev-parse HEAD)"
branch="origin/$DEFAULT_BRANCH"
if [[ "$GITHUB_REF_TYPE" == branch ]] && ! git diff --quiet "$commit" "$branch" -- . ':(exclude)CHANGELOG.md'; then
  echo "Skipping a superseded branch build."
  exit 0
fi

assets=()
for suffix in plugin.jar mod.jar sources.jar; do
  jar="Statfyr-$VERSION-$suffix"
  (cd build/libs && sha256sum "$jar" | diff - "$jar.sha256")
  assets+=("build/libs/$jar" "build/libs/$jar.sha256")
done

# Snapshot published IDs before uploading. Never delete drafts or concurrent additions.
repo="repos/$GITHUB_REPOSITORY"
published="$(gh api --paginate "$repo/releases?per_page=100" --jq '
  .[] | select(.draft == false) | [.id, .tag_name, .prerelease] | @tsv')"
newest="$(awk '$3 == "false" {print $2}' <<< "$published" | cut -d+ -f1 |
  awk '/^v[0-9]+\.[0-9]+\.[0-9]+$/' | sort -V | tail -1)"
if [[ -n "$newest" && "$(printf '%s\n' "$newest" "${tag%%+*}" | sort -V | tail -1)" != "${tag%%+*}" ]]; then
  echo "Skipping $tag because $newest is already published."
  exit 0
fi

notes="$RUNNER_TEMP/notes.md"
bash .github/scripts/generate-changelog.sh "$tag" "$notes" "$VERSION"
flags=(--title "StatFYR $VERSION" --notes-file "$notes" --latest)

# Keep GitHub source archives aligned with the uploaded binaries. Never rewind a tag.
if git show-ref --verify --quiet "refs/tags/$tag"; then
  old="$(git rev-list -1 "refs/tags/$tag")"
  if [[ "$old" != "$commit" ]]; then
    if [[ "$GITHUB_REF_TYPE" != branch ]] || ! git merge-base --is-ancestor "$old" "$commit"; then
      echo "::error::Refusing to replace $tag with an older or unrelated commit."
      exit 1
    fi
    gh api --method PATCH "repos/$GITHUB_REPOSITORY/git/refs/tags/$tag" -f sha="$commit" -F force=false --silent
  fi
fi

if gh release view "$tag" >/dev/null 2>&1; then
  gh release upload "$tag" "${assets[@]}" --clobber
  gh release edit "$tag" "${flags[@]}" --draft=false --prerelease=false

  # Retire only the previous Statfyr naming scheme after the new uploads succeed.
  names="$(gh release view "$tag" --json assets --jq '.assets[].name')"
  for legacy in "Statfyr-$VERSION.jar" "Statfyr-$VERSION-bukkit.jar" "Statfyr-$VERSION-universal.jar" "Statfyr-$VERSION-website.zip"; do
    for name in "$legacy" "$legacy.sha256"; do
      if grep -Fxq "$name" <<< "$names"; then
        gh release delete-asset "$tag" "$name" --yes
      fi
    done
  done
else
  gh release create "$tag" "${assets[@]}" "${flags[@]}" --target "$commit"
fi

# Delete release entries only after GitHub confirms the new stable release.
latest="$(gh api "$repo/releases/latest" --jq '.tag_name')"
[[ "$latest" == "$tag" ]] || { echo "::error::Expected $tag as latest, got $latest"; exit 1; }
while IFS=$'\t' read -r id previous _; do
  if [[ "$id" =~ ^[0-9]+$ && "$previous" != "$tag" ]]; then
    echo "Removing superseded release $previous"
    gh api --method DELETE "$repo/releases/$id" --silent
  fi
done <<< "$published"

# Write only CHANGELOG.md on the default branch, even when publishing a tag.
git show "$branch:CHANGELOG.md" > "$RUNNER_TEMP/previous.md"
bash .github/scripts/merge-changelog.sh "$RUNNER_TEMP/previous.md" "$notes" "$VERSION" "$RUNNER_TEMP/merged.md"
if ! cmp -s "$RUNNER_TEMP/previous.md" "$RUNNER_TEMP/merged.md"; then
  gh api --method PUT "repos/$GITHUB_REPOSITORY/contents/CHANGELOG.md" \
    -f branch="$DEFAULT_BRANCH" -f sha="$(git rev-parse "$branch:CHANGELOG.md")" \
    -f message="docs(changelog): $VERSION [skip ci]" \
    -f content="$(base64 -w0 "$RUNNER_TEMP/merged.md")" --silent
fi
