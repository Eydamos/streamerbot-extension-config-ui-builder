#!/usr/bin/env bash
# Packs the built page into release/streamerbot-extension-config-ui-builder-<tag>.7z and writes its checksum.
#
#   scripts/package-release.sh <tag>
#
# Needs dist/ ("npm run build") and 7z.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"

tag="${1:?usage: scripts/package-release.sh <tag>}"
if [[ ! -f dist/index.html ]]; then
    echo "dist/index.html is missing. Run \"npm run build\" first." >&2
    exit 1
fi

name="streamerbot-extension-config-ui-builder-$tag.7z"
# 7z adds to an existing archive, so the folder starts empty.
rm -rf release
mkdir release

work=$(mktemp -d)
trap 'rm -rf "$work" || true' EXIT
# One folder without the version, so the files do not spread and an update keeps the path of the page.
cp -r dist "$work/config-ui-builder"
root=$PWD
(cd "$work" && 7z a -bso0 -bsp0 "$root/release/$name" config-ui-builder)
(cd release && sha256sum "$name" > "$name.sha256")
echo "release/$name"
