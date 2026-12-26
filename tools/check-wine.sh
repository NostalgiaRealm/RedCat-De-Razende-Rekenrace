#!/bin/bash
# A Windows package in a fresh Wine prefix on a display of its own: what a player sees after a cold
# start, photographed before any input, then the chooser, the menu, a race, and further starts.
# Run it silently. In a container the display and the input are here and Wine runs on the host:
#   /home/rick/Documents/Work/Ports/references/quiet-audio/quiet-audio \
#     bash tools/check-wine.sh PACKAGE NEW_FOLDER [DISPLAY] [STARTS]
# PACKAGE is the installer (.exe) or the portable package (.zip). Look at the pictures afterwards.
set -u
package=$(realpath "$1"); out=$2; screen=${3:-94}; starts=${4:-3}
[ -e "$out" ] && { echo "Choose a new folder"; exit 2; }
mkdir -p "$out"; out=$(realpath "$out"); log="$out/log.txt"
export WINEPREFIX="$out/prefix" WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=;winemenubuilder.exe=d"
unset WAYLAND_DISPLAY
if command -v distrobox-host-exec >/dev/null; then
  on_host() { distrobox-host-exec env -u WAYLAND_DISPLAY WINEPREFIX="$WINEPREFIX" WINEDEBUG=-all WINEDLLOVERRIDES="$WINEDLLOVERRIDES" DISPLAY="$DISPLAY" "$@"; }
  wine() { on_host wine "$@"; }; wineboot() { on_host wineboot "$@"; }; wineserver() { on_host wineserver "$@"; }
  processes() { distrobox-host-exec pgrep -fc "^$1" || true; }
else
  processes() { pgrep -fc "^$1" || true; }
fi
Xvfb ":$screen" -screen 0 1280x800x24 >/dev/null 2>&1 & xvfb=$!
trap 'wineserver -k; kill $xvfb' EXIT
export DISPLAY=":$screen"; sleep 1
note() { echo "$(date +%T.%1N) $*" | tee -a "$log"; }
note "$(sha256sum "$package" | cut -c1-64) $(basename "$package") $(wine --version)"
wineboot -i >/dev/null 2>&1; wineserver -w
if [[ "$package" == *.zip ]]; then
  mkdir "$out/portable"; (cd "$out/portable" && unzip -q "$package")
  exe="$out/portable/redcatrekenrace.exe"
else
  note "install"; wine "$package" /S >>"$out/install.log" 2>&1; note "installer ended with $?"
  exe=$(find "$WINEPREFIX/drive_c" -name redcatrekenrace.exe | head -n 1)
fi
note "program $exe"
shot() { import -window root "$out/$1.png"; }
for start in $(seq "$starts"); do
  t0=$(date +%s%N); wine "$exe" >"$out/run-$start.log" 2>&1 & 
  for at in 1500 3000 5000 8000 12000 18000; do
    while [ $((($(date +%s%N) - t0) / 1000000)) -lt $at ]; do sleep 0.1; done
    shot "start$start-$at"
  done
  if [ "$start" = 1 ]; then
    # the Dutch sign; skip the film; the name; the menu; Start; past the speech into the first race
    xdotool mousemove 320 330 click 1; sleep 8; shot "in1-film"
    xdotool key e; sleep 6; shot "in2-name"
    xdotool type --delay 200 pip; sleep 1; xdotool key Return; sleep 3; shot "in3-menu"
    xdotool key e; sleep 1; xdotool key s; sleep 7; shot "in4-start"; xdotool key e; sleep 3; xdotool key 1; sleep 1; shot "in5-race"
  else # the player of the first start is in the list
    xdotool mousemove 320 330 click 1; sleep 8; xdotool key e; sleep 10; shot "in$((start + 4))-again"
  fi
  note "start $start: $(processes '[A-Z]:.*redcatrekenrace.exe') processes; close"
  xdotool key alt+F4; sleep 4
  note "after closing: $(processes '[A-Z]:.*redcatrekenrace.exe') processes"
done
find "$WINEPREFIX/drive_c/users" -path '*RedCat - De Razende Rekenrace*' -maxdepth 6 | head -n 5 >>"$log"
