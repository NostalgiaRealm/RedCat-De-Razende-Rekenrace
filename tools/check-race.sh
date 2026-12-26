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
cat >"$here/port-race" <<END
#!/bin/bash
# --save FOLDER --seed N --test SCRIPT DATA
HOST_SAVE="\$2" HOST_DATA="\$7" HOST_SCRIPT= exec "$root/build/native/race_trace" --seed "\$4"
END
chmod +x "$here/port-race"
"$python" "$here/port/tools/check_race.py" "$@" "$here/port-race" "$here/out"
