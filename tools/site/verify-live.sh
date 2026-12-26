#!/bin/bash
# The published game and its card, without signing in: every file, the cache rules on errors, and
# play in three browsers. Needs dist/web of the same version. GAME_URL can name another copy.
cd "$(dirname "$0")/../.." || exit 1
export GAME_URL=${GAME_URL:-https://games.nostalgiarealm.com/redcatrekenrace/}
Q=/home/rick/Documents/Work/Ports/references/quiet-audio/quiet-audio
C=/home/rick/Documents/Work/Ports/references/nginx/check-game-cache.py
bad=0; t() { echo "== $1"; shift; "$@" || bad=1; }
t files python3 -I tools/site/public.py "$GAME_URL" dist/web
for f in index.html $(cd dist/web && ls -S src/main-*.js engine/nl-rrr-*.wasm data/nl-*.json assets/preview/preview.jpg data/packs/* | awk -F. '!seen[$NF]++'); do
  t "errors next to $f" python3 -I "$C" --asset "$GAME_URL$f" --missing "$GAME_URL${f%.*}0.${f##*.}" --file "dist/web/$f"
done
for b in chromium firefox webkit; do t "play $b" "$Q" node tools/check-page.mjs "$b"; done
if [ -z "$NO_CARD" ]; then
  t card python3 -I - <<'PY'
import re, sys, urllib.request
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'release-check'}), timeout=60)
page = get('https://www.nostalgiarealm.com/ready-to-play/').read().decode()
at = page.find('games.nostalgiarealm.com/redcatrekenrace/')
picture = re.search(r'<img[^>]+src="([^"]*rekenrace[^"]*)"', page, re.I)
facts = re.search(r'redcatrekenrace&quot;[^>]*Educational', page)
ok = at > 0 and facts and picture and get(picture[1].replace('&#038;', '&')).headers['Content-Type'].startswith('image/')
print('card with link and picture' if ok else 'the card, its link, its facts (inc/games.json) or its picture is missing; the page is cached for 10 minutes'); sys.exit(not ok)
PY
fi
[ $bad = 0 ] && echo "ALL LIVE CHECKS PASSED" || { echo "SOMETHING FAILED"; exit 1; }
