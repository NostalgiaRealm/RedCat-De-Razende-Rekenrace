#!/usr/bin/env bash
# Races the port's own race (port/patches included) against RRR.EXE's machine code in the Unicorn emulator, picture by
# picture: every object, sprite, sound, colour and drawing order must be the same. The tool is the decompilation's
# (original-game-decompiled/redcat-rrr/port/tools/check_race.py); see there for its options.
#   tools/check-race.sh [--map 0,5] [--pictures 1500] ...
# ORIGINAL_NL: the folder with the original files. PYTHON: one with unicorn.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
data="${ORIGINAL_NL:-$root/work/discs/nl}"
python="${PYTHON:-$HOME/.local/share/reverse-engineering/python-analysis/bin/python}"
bash "$root/tools/build-engine.sh" native
cmake --build "$root/build/native" --target race_trace -- --quiet
# The tool expects its own project around it.
here="$root/build/check-race"
rm -rf "$here"
mkdir -p "$here/.work/le"
cp -r "$root/original-game-decompiled/redcat-rrr/tools" "$here/tools"
mkdir -p "$here/port" && cp -r "$root/original-game-decompiled/redcat-rrr/port/tools" "$here/port/tools"
ln -s "$data" "$here/.work/iso"
(cd "$here" && "$python" tools/leparse.py .work/iso/RRR.EXE .work/le/rrr >/dev/null)
cat >"$here/port-race" <<'END'
#!/bin/bash
# --save FOLDER --seed N --test SCRIPT DATA
# One difference is meant: the last races of the first three worlds end with the winner film, which the original forgot
# (docs/functional-parity.md). There a second film has to follow the one of the podium, and is then left out of the comparison.
set -o pipefail
inf=$(find "$2" -iname rrrio.inf)
stage=$(od -An -tu4 -j36 -N4 "$inf" | tr -d ' ') world=$(od -An -tu4 -j44 -N4 "$inf" | tr -d ' ')
run() { HOST_SAVE="$1" HOST_DATA="$3" HOST_SCRIPT= "@RACE@" --seed "$2"; }
if [ "$stage" = 3 ] && [ "$world" -lt 3 ]; then
  run "$2" "$4" "$7" | awk '/^X /{if (++n == 2) next} n == 2 && /^F .* w[a-z]+\.smk /{f++; next} {print} /^E exit/{e=1} END{if (e && f != 1) {print "no winner film"; exit 1}}'
else
  run "$2" "$4" "$7"
fi
END
sed -i "s|@RACE@|$root/build/native/race_trace|" "$here/port-race"
chmod +x "$here/port-race"
"$python" "$here/port/tools/check_race.py" "$@" "$here/port-race" "$here/out"
