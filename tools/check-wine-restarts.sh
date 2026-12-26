#!/bin/bash
# Closes and starts the portable package quickly, again and again, in the prefix that check-wine.sh
# left behind. The player's language must stay Dutch each time: it is English when the storage of
# the start before could not be opened. Prints how many starts lost it.
#   quiet-audio bash tools/check-wine-restarts.sh FOLDER_OF_CHECK_WINE [STARTS] [PAUSE] [PROGRAM]
set -u
folder=$(realpath "$1"); starts=${2:-6}; pause=${3:-0}; exe=${4:-$folder/portable/redcatrekenrace.exe}; lost=0
screen=${SCREEN:-96}; Xvfb ":$screen" -screen 0 1280x800x24 >/dev/null 2>&1 & xvfb=$!
export DISPLAY=":$screen"; sleep 1
on_host() { distrobox-host-exec env -u WAYLAND_DISPLAY WINEPREFIX="$folder/prefix" WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=;winemenubuilder.exe=d" DISPLAY="$DISPLAY" "$@"; }
trap 'on_host wineserver -k; kill $xvfb' EXIT
# The storage starts empty, and the choice that makes it Dutch comes a second before closing.
find "$folder/prefix/drive_c/users" -maxdepth 5 -type d -path '*Roaming/RedCat - De Razende Rekenrace/Local Storage' -exec rm -r {} +
for start in $(seq 0 "$starts"); do
  on_host wine "$exe" >"$folder/restart-$start.log" 2>&1 &
  for _ in $(seq 40); do sleep 0.5; import -window root "$folder/restart-$start.png"; [ "$(stat -c %s "$folder/restart-$start.png")" -gt 300000 ] && break; done
  [ "$start" = 0 ] && { sleep 1; xdotool mousemove 353 640 click 1; sleep 1; xdotool key alt+F4; sleep "$pause"; continue; }
  sleep 1; import -window root "$folder/restart-$start.png"
  # The width of the title's text tells the language: the English one starts further to the left.
  first=$(convert "$folder/restart-$start.png" -crop 1000x30+140+100 +repage -colorspace Gray -threshold 60% -trim -format '%X' info:)
  echo "start $start: the title begins at $first"
  [ "${first#+}" -lt 320 ] && lost=$((lost + 1))
  xdotool key alt+F4; sleep "$pause"
  [ -n "${SHOW:-}" ] && for _ in $(seq 12); do echo "   left: $(distrobox-host-exec pgrep -fa '^[A-Z]:.*redcatrekenrace.exe' | grep -o 'type=[a-z-]*\|utility-sub-type=[a-z._A-Z]*' | tr '\n' ' ')"; sleep 1; done
done
grep -h "Waited\|still in use" "$folder"/restart-*.log
echo "$lost of $starts starts lost the settings"; [ "$lost" = 0 ]
