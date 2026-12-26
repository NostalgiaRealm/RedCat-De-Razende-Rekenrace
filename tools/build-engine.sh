#!/usr/bin/env bash
# Builds the programs of the game: tools/build-engine.sh [web|native|sanitize]
# web: build/engine/{nl,de}/*.{js,wasm}; native: build/native/{nl,de}/*, for tests in a terminal (port/platform/host_native.c)
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
kind="${1:-web}"
mkdir -p "$root/build"
configure=(cmake)
out="$root/build/$kind"
[ "$kind" = sanitize ] && configure=(cmake -DSANITIZE=ON)
if [ "$kind" = web ]; then
    if ! command -v emcmake >/dev/null; then
        # EMSDK: a folder with Emscripten 7.0.5; see README.md
        emsdk="${EMSDK:-$root/toolchain/emsdk}/emsdk_env.sh"
        [ -f "$emsdk" ] || { echo "no Emscripten: set EMSDK to a folder with emsdk 7.0.5 (README.md)" >&2; exit 1; }
        source "$emsdk" >/dev/null 2>&1
    fi
    export EM_CACHE="${EM_CACHE:-$root/build/em-cache}"
    configure=(emcmake cmake)
    out="$root/build/engine${FAULTY:+-faulty}"
fi
"${configure[@]}" -S "$root/port" -B "$out" -G Ninja -DCMAKE_BUILD_TYPE="${BUILD_TYPE:-Release}" -DFAULTY="${FAULTY:-OFF}" \
    -DMEMORY_CHECK="${MEMORY_CHECK:-OFF}" >"$root/build/cmake-$kind.log" 2>&1 || { tail -30 "$root/build/cmake-$kind.log"; exit 1; }
cmake --build "$out" -j "${JOBS:-6}" -- --quiet -k0 2>&1 | cut -c1-300
