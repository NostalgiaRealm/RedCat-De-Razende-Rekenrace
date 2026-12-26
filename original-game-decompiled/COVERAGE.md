# Coverage

State of 26 December 2026.

| program | functions | result |
|---|---|---|
| RRR.EXE, REKEN.EXE, RRRMENU.EXE, INTRO.EXE (Dutch) | 544, 139, 172 and 12 | Source by the upstream project, which reports that all four rebuild byte for byte. The programs on this disc have the same SHA-256 as theirs. The rebuild was **not repeated here**: it needs Watcom C 10.5, which is not available |
| rrr.exe (German) | 1,378 pieces | 1,309 byte-equal to Dutch ones after masking addresses, 42 nearly, 27 new. Every difference in the game's own code was read; the ones that matter are edition data or `EDITION_DE` code in `/port/patches` |
| REKEN.EXE (German) | 981 pieces | 904 equal, 51 nearly, 26 new. As above |
| INTRO.EXE (German) | 1,254 pieces | 1,187 equal, 35 nearly, 32 new. As above |
| RRRM.EXE (German) | 1,506 pieces | 1,245 equal, 72 nearly, 189 new. All of the menu's own functions are in `rrrm/`. Library functions that equal the Dutch ones use the Dutch source |
| MOTOR.EXE | both | Listing and description |
| OVERZICH.EXE, DAVIVIEW.EXE, installers, rww.exe | - | Described from their strings, start files and data. Not decompiled |

A "piece" is a function or a part of one that the listing tool found, libraries included.

## Checked by running

- The port's race against RRR.EXE's machine code in an emulator, on all 23 races, step by step: objects, sprites, sounds, colours and drawing order are the same (`tools/check-race.sh`, the tool is upstream's). This is also the sample check of the Dutch functions.
- 111 screens of both editions against the originals in DOSBox, and the files both write for a new player: `docs/screens.json`.

## Open

- RRRM.EXE was compiled for the port, not back to the original bytes. That it behaves the same rests on reading, on the compared screens and on the compared save files.
- 13 small German functions between 0x10000 and 0x1b000 have no source: copies of library functions, and PLAY_INTRO (0x10696), which nothing calls. They are in `german/listings/RRRM.EXE.lst`.
