# Is it the same game?

The game is compiled from the decompiled source. For the four Dutch programs the [decompilation project](https://github.com/NL-Retro-Decomps/redcat-rrr) reports that they rebuild byte for byte; that was **not repeated here**. The German menu was decompiled for this port. What the port changes in the source is in `port/patches/`, and in `original-game-decompiled/rrrm/` where it says `PORT`. More: [coverage](../original-game-decompiled/COVERAGE.md).

## Compared with the original

The originals ran in DOSBox Staging, not on a PC of the time.

| what | result | how |
|---|---|---|
| Races | all 23 the same as RRR.EXE's machine code in an emulator: objects, sprites, sounds, colours, drawing order, step by step. The last races of worlds 1 to 3 then show the winner film, which the original forgot | `tools/check-race.sh` |
| Screens of both editions | 111 of 111 pictures compared, 0 open problems. 20 differ on purpose or by the moment of the picture | `npm run screens`, [screens.json](screens.json) |
| Saves of a new player, prizes, sounds of the programs | 11 comparisons: 8 the same, 3 with a deliberate difference | `behavior` in screens.json |
| Fixed tables | none is too small for a number a player can choose, after the corrections below | [table-limits.md](table-limits.md) |
| Unused files | the same list | [hidden-content.md](hidden-content.md) |

**Editions:** only the Dutch and German ones are known. A web search on 26 December 2026 (MobyGames, My Abandonware and others) found no English or French edition.

**Not measured against the original:** the speed of a race on a PC of the time. The original has no timer in the race. The port's 30 steps a second is a choice, [explained here](intentional-differences.md). A comparison with a Pentium in 86Box was not made.

## Time

A race takes 30 steps a second and is drawn as often as the screen shows. With the same start and the same timed keys all racers were in the same place after 240 steps at about 60 pictures a second, unlocked (843 to 1,260 at 1920 x 1080 on the development computer) and on an eight times slowed imitated phone (55 to 116; with the computer fully busy it was 30 and the race slowed to 26 steps), also after a pause. The exercises and menus wait with the original's 18.2 Hz clock.

## Mistakes of the original that were corrected

`tools/check-fixes.py` provokes each of them in the compiled programs, with a memory checker, and fails when one is back.

| where | what happened | now |
|---|---|---|
| Memory | a click below the last row of cards ended the program | nothing happens |
| Help of Memory | copied three cards of two | two |
| Help of Grote getallenspel | wrote about 99,000 bytes past the picture | stays inside |
| Wat is waar? | could divide by zero, which ended the program | another sum |
| Sums | at most 60 different series | different each time |
| Report | the month before | the right month |
| Help with the sound off | over in a blink | each part takes its time |
| Race | turbo.wav was played too fast; the volume by distance was worked out and not used | right speed; far away is softer |
| Names, Dutch | a fifth name moved the fourth over the results of the race | the oldest one goes |
| Name question, Dutch | the mouse did nothing | works |
| Class, sound, keys | written only when the menu ended | written at once |
| Last race of a world | the winner film came only for worlds that end in the fourth race | for each world |
| New player, German | saved only at the end; a name could be empty, and lost an umlaut at either end | saved at once; needs a name; umlauts stay |
| New player after another, German | wiped the one who played before, and began at that one's stage | begins at the start; the other stays |
| Keys, German | the key for *schießen* was used for *springen* and the other way round | each its own |
| OK button, German | listened to N, not to the underlined O | O |

## Left as it is

- FINISH.WAV is missing from the German disc, so its closing film has no such sound.
- Results that no longer fit in the graph of the report are not drawn. The totals count them.
- Dutch leftovers in German texts.

## What was tested

26 December 2026, on Fedora Linux, without a visible window. The commands are in [AGENTS.md](../AGENTS.md#checks).

**Played for real** (`tools/check-play.mjs`: Chromium and WebKit in Dutch, Firefox in German): the first world for groep 6. Handig rekenen with a wrong answer, Memory, the three races with a boost and a rocket, one of them not won, the podiums and the winner film; then closed, opened again and the player was there.

**Only started:** the other 20 races, every exercise in every groep, report, controls, sound, high scores, closing film and ending from prepared saves, in both editions.

| what | result |
|---|---|
| Page: keys, settings, touch, places of the buttons, controller in menu and race | Chromium, Firefox, WebKit |
| Developer section, and that it keeps the saves safe | Chromium, Firefox, WebKit |
| Flicker between steps | all 23 races 300 steps in Chromium; the first race 900 steps in Firefox and WebKit; the check fails on a faulty build |
| Every race, exercise and menu in a build that stops at an access outside a table | both editions |
| Sound, recorded | film, menu and race play in the three browsers without gaps |
| A server that refuses requests (429 with and without Retry-After, 503) | three browsers: waits, says so, goes on. 61 requests up to the menu, 3 more for a race |
| Website update from a simulated 0.9.0 with a real browser cache | player and settings kept, an old tab goes on, 0.3 MB instead of 17.1 MB fetched again |
| Chrome 159 on an Android 15 emulator, real taps | both editions, portrait and landscape, about 40 to 57 pictures a second with a software GPU. The engine takes 32 MB |
| Linux package | both editions, 60 pictures a second, player kept |
| Windows installer and zip, each in a fresh Wine 11.23 prefix | the language screen within 5 seconds without any input, film, name, menu, a race; closes with Alt+F4; three starts, player kept; the window shows the last picture of a menu that stands still (`tools/check-wine-picture.sh`; an earlier build kept an older one) |
| The website, signed out (`tools/site/verify-live.sh`) | all 110 files are the release's, gzip, ranges, 404 and 416 as they should be; the page check in Chromium, Firefox and WebKit; `?edition=nl` and `?edition=de` open that edition |
| A build from a fresh clone | the same website byte for byte; plays from another folder on another address |

**Controller:** simulated input only, no physical one. **Vibration:** none in either edition.

**Not tested:** Windows itself, a Mac, a real phone, every ending and every groep to the end. **Printing:** the game has no Print command.

## Downloads that end early (26 December 2026)

- Symptom: A download that ended early (a 200 or 206 with too few bytes, or a broken connection) was not asked for again by itself. The port stopped with an error, asked the player or used the short data. Servers that limit requests cause this: Chromium joins a cached piece with a refused one and reports no error.
- Correction: Too few bytes now count as a refusal: all downloads wait 1, 2, 4, 8, 16 and 30 seconds (or as long as Retry-After asks) and the file is asked for again, past the browser's cache. The player is asked only after the last attempt.
- Check: `node tools/check-short-answers.mjs [chromium|firefox|webkit]` runs the port's own download functions against a local server that cuts the first one or three answers. Passed in Playwright Chromium, Firefox and WebKit.
- In the game: `tools/check-rate-limit.mjs` with every fifth data answer also cut in half (71 answers, local server, Chromium): the race ran, was saved, and all packs in memory matched the release.
- Second round, start-up files: A program that ended early was compiled while it arrived. Firefox never answers then, so the game stayed on the loading screen. The first check used one data file only and missed this. The program is now read whole and then compiled. Lists that do not parse and files shorter than announced are asked for again. Check: the first answer of every whole data file was cut half-way without a length, or refused with 429 or 503 (Chromium), or the connection was broken (Chromium and Firefox). The port asked for each again by itself and started. Cut answers were tested in Playwright Chromium, Firefox and WebKit. `tools/check-rate-limit.mjs` passed too. Local server. Android was not tested.
- Released in 1.0.1 on 27 December 2026.
- Desktop packages of 1.0.1: The Linux app started and played under Xvfb. The Windows installer and zip each started and closed twice; nothing was played in them (Wine 11.23, fresh prefixes, first screen photographed without input). Native Windows and the macOS packages were not started by hand.
- Website update to 1.0.1, on a local copy of the live site in Chromium: Passed, except one check of the driving speed in one run: the car stood at the start lights. Three seconds of driving gave the same speed in the old and the new version.
