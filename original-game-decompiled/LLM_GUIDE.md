# Guide

Read `/AGENTS.md` first for the port. This page is about the original programs.

| question | place |
|---|---|
| What is confirmed about the Dutch programs, with addresses | `redcat-rrr/docs/research/discoveries.md` |
| File formats: archives, sprites, maps, fonts | `redcat-rrr/docs/reference/file-formats.md` |
| The race | `redcat-rrr/src/*.c`: `main.c` (loop), `drive.c`, `ai.c`, `objects.c`, `map.c`, `hud.c`, `order.c` (drawing order), `drawing` in `new2io.c` |
| The exercises | `redcat-rrr/src/reken/`: `module1.c` Handig rekenen, `module2.c` Wat is waar?, `module3.c` Memory, `module4.c` Grote getallenspel |
| The Dutch menu | `redcat-rrr/src/rrrmenu/` |
| The German menu | `rrrm/`: `m_main.c` (main menu, list of players), `m_start.c`, `m_opties.c`, `m_bedien.c`, `m_score.c`, `gameinfo.c` (the state file) |
| A German function by address | `german/*.match.tsv`, then the Dutch source or `german/listings/` |
| What the programs tell each other | RRRIO.INF, 0x228 bytes: `redcat-rrr/src/rrr.h`; exit codes 40, 42, 43, 255: `README.md` here |

Speed: the race has no timer. Each picture is one step (`main.c`), as fast as the PC allowed. The exercises and menus wait with the 18.2 Hz clock.

Tools for more of this work are in `/tools/decomp`. They read copies of the discs in `work/discs/nl` and `work/discs/de`. Example, a German function with names and strings:

    re-python tools/decomp/disassemble.py work/discs/de/RRRM.EXE original-game-decompiled/german/RRRM.EXE.names 0x103de

`disassemble16.py` does the same for MOTOR.EXE, `write_german_listings.py` made the listings, `match_programs.py` the comparison.
