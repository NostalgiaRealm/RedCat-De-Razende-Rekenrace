#!/bin/bash
# Does the window show the last picture of the game? Under Wine a menu that stood still sometimes kept an older one.
# Starts the program with the player that check-wine.sh left in its prefix, opens the menu, and compares the display
# with what the page itself shows. Prints how many starts were behind.
#   quiet-audio bash tools/check-wine-picture.sh FOLDER_OF_CHECK_WINE DISPLAY PORT [STARTS]
set -u
cd "$(dirname "$0")/.."; out=$(realpath "$1"); starts=${4:-3}; behind=0
exe=$(find "$out/portable" "$out/prefix/drive_c" -name redcatrekenrace.exe 2>/dev/null | head -n 1)
Xvfb ":$2" -screen 0 1280x800x24 >/dev/null 2>&1 & x=$!
export DISPLAY=":$2"; sleep 1
on_host() { distrobox-host-exec env -u WAYLAND_DISPLAY WINEPREFIX="$out/prefix" WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=;winemenubuilder.exe=d" DISPLAY="$DISPLAY" "$@"; }
trap 'on_host wineserver -k; kill $x' EXIT
for start in $(seq "$starts"); do
  on_host wine "$exe" --remote-debugging-port="$3" >"$out/picture.log" 2>&1 &
  sleep 9; xdotool mousemove 320 330 click 1; sleep 5; xdotool key e; sleep 6
  import -window root "$out/picture-$start.png"
  node tools/lib/page-picture.mjs "$3" "$out/page-$start.png" || behind=$((behind + 1))
  convert "$out/picture-$start.png" -crop "$(identify -format '%wx%h' "$out/page-$start.png")+4+70" +repage "$out/window.png" # inside the window's frame
  n=$(compare -metric AE -fuzz 12% "$out/window.png" "$out/page-$start.png" null: 2>&1 | cut -d' ' -f1)
  echo "start $start: $n points differ"; [ "$(printf %.0f "$n")" -lt 3000 ] || behind=$((behind + 1))
  xdotool key alt+F4; sleep 3
done
echo "$behind of $starts behind"; [ "$behind" = 0 ]
