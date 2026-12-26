# Hosting the game

`dist/web/` is the whole website: about 110 plain files, 48 MB. The game runs in the player's browser, so the server only hands out files. No database, no Node.js, no special headers.

## On your own server

1. Build it (`npm ci`, `npm run build`) or unpack the `-web.zip` of a release.
2. Put the content of `dist/web/` in any folder of an HTTPS site. The address must end in `/`. All addresses inside are relative, so any folder name works.
3. Check the types below.

| extension | type | why |
|---|---|---|
| `.js` | `text/javascript` | with another type the browser refuses it |
| `.wasm` | `application/wasm` | with another type the game starts slower |
| `.json` | `application/json` | |
| `.gz` | `application/octet-stream`, **without** `Content-Encoding: gzip` | the game unpacks these itself |
| `.wav` | `audio/wav` | the sounds of the language screen |
| `.webp`, `.jpg` | the usual image types | |

- **HTTPS** is needed for controllers and saved games in some browsers. `http://localhost` works too.
- **Caching:** files in `src/`, `engine/` and `data/` have a hash in their name and never change: `Cache-Control: public, max-age=31536000, immutable`. `index.html`, `favicon.ico` and `assets/` keep their names: `no-cache`.
- **Errors:** never let a 404 or an error page be cached (`no-store`), and never answer a missing file with the start page.
- **Compression:** gzip for `.js`, `.css`, `.json`, `.wasm` and `.html`. Leave `.gz` alone.
- **Byte ranges** are not needed.
- **Request limits:** a cold start asks for about 60 files up to the menu (17 MB), a race for 3 more. On 429 or 503 the game waits, tells the player, and goes on.
- **Updates:** copy the new files first and `index.html` last, and keep the old files: open tabs still use them.

`tools/site/redcatrekenrace.conf` is a complete Nginx example with these rules.

## games.nostalgiarealm.com

| | |
|---|---|
| address | <https://games.nostalgiarealm.com/redcatrekenrace/> |
| folder | `/var/www/games.nostalgiarealm.com/redcatrekenrace`, owned by the upload account |
| route | `/etc/nginx/snippets/redcatrekenrace.conf`, from `tools/site/redcatrekenrace.conf` |
| 404 and 416 | the server's shared handlers; no `error_page` in the route |

First time: `tools/site/make-kit.sh` sends the release and the install script to the server, and the command it prints is run there once with sudo. It sets up the folder and the route, checks the game on the public address and only then places the card on Ready to Play. Later versions: `tools/deploy-website.sh`. After both: `tools/site/verify-live.sh`.

Live since 26 December 2026. The card also needs, without sudo: facts in the website theme's `inc/games.json`, evidence in `maintenance/games-list/sources.json` and Dutch, Spanish and German texts in `inc/lang/ready-to-play.json`. Without them the game has no type, platform or language in the list. The page is cached for up to 10 minutes.
