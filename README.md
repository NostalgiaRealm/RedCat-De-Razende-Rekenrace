# RedCat: De Razende Rekenrace in the browser

Race the cat RedCat against Brutus and Snitch, and do sums in between for fuel, repairs, boosts and rockets. A port of the DOS game by Davilex to the browser, phones, Windows, Linux and macOS, with both editions:

- *RedCats Razende Rekenrace* (1996), Dutch
- *RedCats Rasendes Rechenrennen* (1997), German, with its own menu, speech and films

**Play: <https://games.nostalgiarealm.com/redcatrekenrace/>** · Downloads: [GitHub](https://github.com/NostalgiaRealm/RedCat-De-Razende-Rekenrace/releases/latest), [GitLab](https://gitlab.com/Nostalgia_Realm/RedCat-De-Razende-Rekenrace/-/releases) · [Changelog](CHANGELOG.md)

The game itself is the original code: the source from the [decompilation by NL Retro Decomps](https://github.com/NL-Retro-Decomps/redcat-rrr) (MIT), compiled to WebAssembly. This repository is a fork of it, with its history, and builds on their work. New are the parts around it: drawing with WebGL, sound, input, saving and the settings, and the menu program of the German edition, which was decompiled for this port. Made with AI-assisted reverse engineering.

## Controls

| action | keyboard | controller | touch |
|---|---|---|---|
| drive in eight directions | arrow keys | left stick or D-pad | left thumb |
| boost, jump | Enter | A or RT | boost button |
| rocket | right Shift | B or LT | rocket button |
| horn | T | Y | horn button |
| pause | P | Start | pause button |
| stop the race | Esc or S | Back | in the pause question |
| menus and exercises | mouse, or the underlined letters | right stick moves the pointer, A clicks; D-pad jumps between buttons; B goes back | tap |
| skip a film or speech | E | X (Square) | tap |
| settings | cogwheel | L3 | cogwheel |
| hide the port's buttons | F9 | R3 | three fingers |

The arrow keys, boost and rocket can be changed in the game itself (Bediening, Bedienung). No controller vibrates: DOS joysticks could not, and neither edition has code for it.

## What was tested

See [docs/functional-parity.md](docs/functional-parity.md) for details and [docs/releases/](docs/releases/) for each version. **This is no claim of full parity.** The first world was played through; most other races and exercises were only started. The packages were not tried on Windows itself, on a Mac or on a real phone.

Different on purpose: [docs/intentional-differences.md](docs/intentional-differences.md).

## Run it yourself

You need Node.js 24. Everything else, the packed game files and the compiled programs too, is in this repository.

```bash
npm ci
```

```bash
npm run build
```

```bash
npm start
```

Then open <http://127.0.0.1:4180/>. The website is the folder `dist/web/`; [docs/hosting.md](docs/hosting.md) says how to put it on your own server.

Desktop packages, into `release/`:

```bash
npm run desktop:linux
```

```bash
npm run desktop:win
```

```bash
npm run desktop:mac
```

The last one needs a Mac. The packages are not signed by a known company, so Windows and macOS ask before the first start.

## Change the game

`npm run engine web` compiles the C code (Emscripten 7.0.5, CMake, Ninja). `npm run data` packs the game's files again; that needs your own copy of the discs. [AGENTS.md](AGENTS.md) explains the parts.

## Credits and licenses

- Decompiled source of the Dutch game, and the parts of its own port that are used here (the DOS stand-ins and the film decoder): the redcat-rrr contributors, [NL-Retro-Decomps/redcat-rrr](https://github.com/NL-Retro-Decomps/redcat-rrr), revision `3cc76798f22f168dd9f83384f2e5ca70ee2591ff`, [MIT license](original-game-decompiled/redcat-rrr/LICENSE). The license text is in the website and in every download.
- The game and its pictures, sounds, films and texts belong to their owners.
