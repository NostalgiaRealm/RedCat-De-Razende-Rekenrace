#!/usr/bin/env bash
# port/patches/ as commits, to work on them: tools/patches.sh open puts the decompilation's source with one commit per
# patch in work/patchwork; tools/patches.sh save writes the commits back as patches.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
work="$root/work/patchwork"
export GIT_AUTHOR_NAME=NostalgiaRealm GIT_AUTHOR_EMAIL=66335078+NostalgiaRealm@users.noreply.github.com
export GIT_COMMITTER_NAME=$GIT_AUTHOR_NAME GIT_COMMITTER_EMAIL=$GIT_AUTHOR_EMAIL
case "${1:-}" in
open)
    [ -e "$work" ] && { echo "$work is there already"; exit 1; }
    mkdir -p "$work"
    cp -r "$root/original-game-decompiled/redcat-rrr/src/." "$work"
    git -C "$work" init -q
    git -C "$work" add -A
    git -C "$work" commit -qm decompilation
    git -C "$work" tag base
    for patch in "$root"/port/patches/*.patch; do git -C "$work" am -q --keep-cr "$patch"; done
    ;;
save)
    rm -f "$root"/port/patches/*.patch
    git -C "$work" format-patch -q --zero-commit --no-signature --no-numbered --no-stat -o "$root/port/patches" base
    ls "$root/port/patches"
    ;;
*) echo "usage: tools/patches.sh open|save"; exit 1 ;;
esac
