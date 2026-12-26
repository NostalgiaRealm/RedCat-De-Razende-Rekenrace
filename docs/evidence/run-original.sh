#!/bin/bash
# Runs the original DOS game in DOSBox Staging, silently and on a virtual display, and takes pictures.
#   run-original.sh UNPACKED_DISC nl|de NEW_WORK_DIR DISPLAY_NUMBER STEP...
# STEP: wait:SECONDS  key:XDOTOOL_KEY  type:TEXT  click:X:Y (in 640x480)  shot:NAME
# UNPACKED_DISC is only read. ARGS adds options for MOTOR, e.g. ARGS=/NI to skip the film. CMD replaces the program line.
set -uo pipefail
Q=/home/rick/Documents/Work/Ports/references/quiet-audio/quiet-audio
disc=$(readlink -f "$1"); ed=$2; w=$(readlink -m "$3"); n=$4; shift 4
[ -e "$w" ] && { echo "$w exists" >&2; exit 2; }
if [ "$ed" = nl ]; then dir=RCREKEN; else dir=RCRECHEN; fi
g="$w/c/DAVILEX/$dir"; mkdir -p "$g"
find "$disc" -maxdepth 1 -type f -exec cp -t "$g" {} +; chmod -R u+w "$w"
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
[render]
aspect = off
integer_scaling = off
glshader = none
[cpu]
core = auto
cputype = pentium
cpu_cycles = ${CYCLES:-40000}
cpu_cycles_protected = ${CYCLES:-40000}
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
${CMD:-MOTOR /DAVILEX ${ARGS:-}}
C
Xvfb :$n -screen 0 1024x800x24 >/dev/null 2>&1 & xp=$!; sleep 1
env -u WAYLAND_DISPLAY DISPLAY=:$n "$Q" ${RECORD:+--record "$RECORD"} distrobox-host-exec env -u WAYLAND_DISPLAY DISPLAY=:$n SDL_VIDEODRIVER=x11 /usr/bin/dosbox --noprimaryconf --nolocalconf -conf "$w/dosbox.conf" > "$w/log.txt" 2>&1 & qp=$!
export DISPLAY=:$n; X=0; Y=0
find_window() { read -r X Y < <(xwininfo -root -tree 2>/dev/null | grep -E '640x480\+' | tail -1 | sed -E 's/.* \+(-?[0-9]+)\+(-?[0-9]+)$/\1 \2/'); X=${X:-0}; Y=${Y:-0}; }
for s in "$@"; do case $s in
 wait:*) sleep "${s#*:}";;
 key:*) xdotool keydown "${s#*:}"; sleep .25; xdotool keyup "${s#*:}"; sleep .2;;
 type:*) for ((i=5;i<${#s};i++)); do xdotool keydown "${s:i:1}"; sleep .12; xdotool keyup "${s:i:1}"; sleep .1; done;;
 click:*) find_window; IFS=: read -r _ x y <<<"$s"; xdotool mousemove $((X+x)) $((Y+y)); sleep .4; xdotool mousedown 1; sleep .15; xdotool mouseup 1; sleep .3;;
 shot:*) find_window; import -window root -crop 640x480+$X+$Y +repage "$w/${s#*:}.png";;
 streams) distrobox-host-exec pactl list sink-inputs | grep -i 'application.name\|process.binary' | sort | uniq -c > "$w/streams.txt";;
esac; done
kill $qp 2>/dev/null; distrobox-host-exec pkill -f -- "-conf $w/dosbox.conf"; sleep 1; kill $xp 2>/dev/null; true
