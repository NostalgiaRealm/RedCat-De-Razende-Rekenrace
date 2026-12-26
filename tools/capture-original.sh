#!/bin/bash
# Photographs the original programs in DOSBox Staging, silently and on a virtual display, along the steps of
# tools/lib/screen-runs.mjs (started by tools/capture-screens.mjs original).
#   capture-original.sh UNPACKED_DISC nl|de NEW_WORK_DIR DISPLAY_NUMBER SAVE_DIR "PROGRAM /ARGS" STEP...
# From docs/evidence/run-original.sh; new are the saves, starting one program, and waiting until a picture stands still.
set -uo pipefail
here=${HERE:-$(dirname "$(readlink -f "$0")")}
Q=/home/rick/Documents/Work/Ports/references/quiet-audio/quiet-audio
disc=$(readlink -f "$1"); ed=$2; w=$(readlink -m "$3"); n=$4; save=$5; cmd=$6; shift 6
[ -e "$w" ] && { echo "$w exists" >&2; exit 2; }
if [ "$ed" = nl ]; then dir=RCREKEN; else dir=RCRECHEN; fi
g="$w/c/DAVILEX/$dir"; mkdir -p "$g"
find "$disc" -maxdepth 1 -type f -exec cp -t "$g" {} +; [ -n "$(ls "$save" 2>/dev/null)" ] && cp "$save"/* "$g/"; chmod -R u+w "$w"
cat > "$w/dosbox.conf" <<C
[sdl]
fullscreen = false
output = texture
windowresolution = 640x480
mouse_capture = seamless
[dosbox]
memsize = 16
machine = svga_s3
startup_verbosity = quiet
[joystick]
joysticktype = ${JOY:-disabled}
[render]
aspect = off
integer_scaling = off
glshader = none
[cpu]
core = auto
cputype = pentium
cpu_cycles = ${CYCLES:-60000}
cpu_cycles_protected = ${CYCLES:-60000}
[sblaster]
sbtype = sb16
sbbase = 220
irq = 7
dma = 1
hdma = 5
[autoexec]
@echo off
set BLASTER=A220 I7 D1 H5 T6
mount c "$w/c"
mount d "$disc" -t cdrom -label ${dir}
c:
cd \\DAVILEX\\$dir
time 12:00:30
$cmd
C
Xvfb :$n -screen 0 1024x800x24 >/dev/null 2>&1 & xp=$!; sleep 1
env -u WAYLAND_DISPLAY DISPLAY=:$n "$Q" distrobox-host-exec env -u WAYLAND_DISPLAY DISPLAY=:$n SDL_VIDEODRIVER=x11 /usr/bin/dosbox --noprimaryconf --nolocalconf -conf "$w/dosbox.conf" > "$w/log.txt" 2>&1 & qp=$!
export DISPLAY=:$n; X=0; Y=0
find_window() { read -r X Y < <(xwininfo -root -tree 2>/dev/null | grep -E '640x480\+' | tail -1 | sed -E 's/.* \+(-?[0-9]+)\+(-?[0-9]+)$/\1 \2/'); X=${X:-0}; Y=${Y:-0}; }
grab() { find_window; import -window root -crop 640x480+$X+$Y +repage "$1"; }
sum() { convert "$1" rgb:- | md5sum; }
# still SECONDS_AT_MOST TIMES: until the picture is the same TIMES times in a row and not black
still() {
  local end=$((SECONDS+$1)) last= now same=0
  while [ $SECONDS -lt $end ]; do
    grab "$w/now.png"; now=$(sum "$w/now.png")
    if [ "$now" = "$last" ] && [ "$(convert "$w/now.png" -unique-colors -format %w info:)" -gt 24 ]; then same=$((same+1)); else same=0; fi
    [ $same -ge $2 ] && return
    last=$now; sleep .3
  done
}
sleep 2
for s in "$@"; do case $s in
 wait:*) IFS=: read -r _ ms _ <<<"$s"; sleep "$(awk "BEGIN{print $ms/1000}")";;
 load) still 25 4;;
 key:*) k=${s#*:}; case $k in Enter) k=Return;; esac; xdotool keydown "$k"; sleep .25; xdotool keyup "$k"; sleep .3;;
 type:*) for ((i=5;i<${#s};i++)); do xdotool keydown "${s:i:1}"; sleep .12; xdotool keyup "${s:i:1}"; sleep .1; done;;
 move:*|click:*) find_window; IFS=: read -r _ x y <<<"$s"; xdotool mousemove $((X+x)) $((Y+y)); sleep .4
   case $s in click*) xdotool mousedown 1; sleep .15; xdotool mouseup 1; sleep .3;; esac;;
 shot:*) still 6 2; cp "$w/now.png" "$w/${s#*:}.png";;
 finish:*) distrobox-host-exec python3 -I "$here/finish-original.py" "$w/dosbox.conf" ${s#*:};;
 change) grab "$w/before.png"; for ((i=0;i<60;i++)); do sleep .25; grab "$w/now.png"; [ "$(compare -extract 640x60+0+415 -metric AE "$w/before.png" "$w/now.png" null: 2>&1 | cut -d' ' -f1)" -gt 25000 ] && break; done;;
 save:*) sv=${s#*:}; sv="$w/${sv%%:*}"; mkdir "$sv"; for f in "$g"/*.{INF,RRR,SVE,SMD,DAT,inf,rrr,sve,smd,dat}; do [ -f "$f" ] && ! cmp -s "$f" "$disc/$(basename "$f")" && cp "$f" "$sv/"; done; python3 "$here/read-save.py" "$sv" > "$sv.json";;
 now:*) grab "$w/${s#*:}.png";;
esac; done
kill $qp 2>/dev/null; distrobox-host-exec pkill -f -- "-conf $(printf %s "$w" | sed "s/[][()*.+?]/./g")/dosbox.conf"; sleep 1; kill $xp 2>/dev/null; rm -rf "$w/c"; true
