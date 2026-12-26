#!/bin/bash
# The Windows packages, made on Linux. electron-builder starts the installer once under Wine to get its uninstaller; in a
# container that Wine ran on the user's own desktop and hung there. Here it gets a display and a prefix of its own.
#   /home/rick/Documents/Work/Ports/references/quiet-audio/quiet-audio bash tools/package-windows.sh
set -euo pipefail
cd "$(dirname "$0")/.."
unset WAYLAND_DISPLAY
work=$(mktemp -d "$PWD/work/wine-build.XXXXXX"); screen=${SCREEN:-97}
Xvfb ":$screen" -screen 0 1024x768x24 >/dev/null 2>&1 & xvfb=$!
export DISPLAY=":$screen" WINEPREFIX="$work/prefix" WINEDEBUG=-all WINEDLLOVERRIDES="mscoree,mshtml=;winemenubuilder.exe=d"
if command -v distrobox-host-exec >/dev/null; then
  mkdir "$work/bin"
  for p in wine wineserver; do
    printf '#!/bin/bash\nexec distrobox-host-exec env -u WAYLAND_DISPLAY DISPLAY="%s" WINEPREFIX="%s" WINEDEBUG=-all WINEDLLOVERRIDES="%s" %s "$@"\n' "$DISPLAY" "$WINEPREFIX" "$WINEDLLOVERRIDES" "$p" > "$work/bin/$p"
    chmod +x "$work/bin/$p"
  done
  export PATH="$work/bin:$PATH"
fi
trap 'wineserver -k || true; kill $xvfb; rm -rf "$work"' EXIT
sleep 1
npx --no-install electron-builder --win --x64 --publish never "$@"
