#!/bin/bash
# install-on-server.sh : run once with sudo on the web server, from the folder that holds this kit (tools/site) and the release (redcatrekenrace/, sent by deploy-website.sh).
# 1. the game's folder, 2. the Nginx route: checked before it is used and put back on an error, 3. asks for every file on the public address,
# 4. only then the card on Ready to Play. Can be run again. Nothing else on the server is touched.
set -euo pipefail; [ "$(id -u)" = 0 ] || { echo 'run with sudo'; exit 1; }
D=$(cd "$(dirname "$0")" && pwd -P); W=/var/www/games.nostalgiarealm.com/redcatrekenrace; U=${SUDO_USER:-rick}; A=https://games.nostalgiarealm.com/redcatrekenrace/
S=/etc/nginx/snippets/redcatrekenrace.conf; V=/etc/nginx/sites-available/games.nostalgiarealm.com; L='    include /etc/nginx/snippets/redcatrekenrace.conf;'; N='    include /etc/nginx/snippets/dorapurpleplanet.conf;'
(cd "$D" && sha256sum --quiet --strict -c SHA256SUMS)
if [ ! -e "$W" ]; then [ -s "$D/redcatrekenrace/index.html" ] || { echo 'the release is missing'; exit 1; }; mv "$D/redcatrekenrace" "$W"; fi
[ ! -L "$W" ]; chown -R "$U":www-data "$W"; find "$W" -type d -exec chmod 755 {} +; find "$W" -type f -exec chmod 644 {} +
B=$(mktemp -d /var/backups/redcatrekenrace.XXXXXX); cp -p "$V" "$B/vhost"; if [ -f "$S" ]; then cp -p "$S" "$B/snippet"; fi
back() { cp -p "$B/vhost" "$V"; if [ -f "$B/snippet" ]; then cp -p "$B/snippet" "$S"; else rm -f "$S"; fi; echo "$1; the old configuration is back"; exit 1; }
install -m 644 "$D/redcatrekenrace.conf" "$S"
if ! grep -qxF "$L" "$V"; then [ "$(grep -cxF "$N" "$V")" = 1 ] || back 'the place for the route was not found'; sed -i "s|^$N\$|&\n\n$L|" "$V"; fi
nginx -t || back 'Nginx refused the route'; systemctl reload nginx; sleep 2; echo "route ready, backup in $B"
while IFS= read -r f; do [ "${f%.gz}" != "$f" ] && [ -e "$W/${f%.gz}" ] && continue; u=${f#index.html}
curl -fsS --resolve games.nostalgiarealm.com:443:127.0.0.1 "$A$u" | cmp - "$W/$f" || { echo "$A$u does not answer as it should; no card placed"; exit 1; }; done < <(cd "$W" && find . -type f -printf '%P\n'); echo "every file answers: $A"
cd /opt/nostalgiarealm-wp; T=import/maintenance/add-redcatrekenrace; [ ! -L import ] && [ ! -L import/maintenance ] && [ ! -L "$T" ]; install -d -m 755 "$T"; install -m 644 "$D"/card/{add-card.php,card.html,alt.txt,picture.png} "$T/"
docker compose run --rm -T cli wp eval-file /import/maintenance/add-redcatrekenrace/add-card.php apply
python3 -I - <<'P'
from pathlib import Path; import hashlib
for u in ('/ready-to-play/', '/ready-to-play/index.md', '/llms.txt', '/llms-full.txt', '/wp-sitemap-posts-page-1.xml'):
    k = b'httpswww.nostalgiarealm.com' + u.encode(); d = hashlib.md5(k).hexdigest(); p = Path('/var/cache/nginx/wp') / d[-1] / d[-3:-1] / d
    if p.is_file() and b'KEY: ' + k + b'\n' in p.open('rb').read(4096): p.unlink(); print('renewed', u)
P
echo 'All done.'
