#!/usr/bin/env bash
# One program of the native build without window or sound, on a script (port/platform/host_native.c):
#   tools/run-native.sh de rrrm SAVE_FOLDER "wait:3000 shot:menu.ppm quit" /MENU
# ORIGINAL_NL, ORIGINAL_DE: the folders with the original files (default work/discs/{nl,de})
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
edition=$1 program=$2 save=$3 script=$4
shift 4
data=ORIGINAL_${edition^^}
mkdir -p "$save"
HOST_DATA="${!data:-$root/work/discs/$edition}" HOST_SAVE="$save" HOST_SCRIPT="$script" \
    timeout "${LIMIT:-120}" "${NATIVE:-$root/build/native}/$edition/$program" "$@"
