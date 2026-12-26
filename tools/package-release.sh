#!/bin/bash
# Collects the files of a release in release/VERSION/: the desktop packages that are there already,
# the web build, the committed source, and the checksums. It overwrites, and removes nothing.
set -euo pipefail
cd "$(dirname "$0")/.."
v=$(node -p "require('./package.json').version"); out=release/$v; name=redcat-razende-rekenrace-$v
[ -z "$(git status --porcelain)" ] || { echo "commit first"; exit 1; }
mkdir -p "$out"
mv release/"$name"-{linux-x86_64.AppImage,linux-x64.tar.gz,win-x64.exe,win-x64.zip} "$out/"
cp release/integrity-*.json "$out/"
(cd dist/web && zip -qr -FS "../../$out/$name-web.zip" .)
mkdir -p work/license; cp dist/web/assets/licenses.txt work/license/LICENSE.txt; zip -qj "$out/$name-web.zip" work/license/LICENSE.txt
git archive --format=tar.gz --prefix="$name/" -o "$out/$name-source.tar.gz" HEAD
(cd "$out" && sha256sum "$name"-* > SHA256SUMS.txt && cat SHA256SUMS.txt)
