# Decompiled programs

What the two discs' programs do, as source and listings. Nothing here is changed for the port, apart from the places marked `PORT` in `rrrm/`; the port's changes to the Dutch source are the patches in `/port/patches`.

| folder | what |
|---|---|
| `redcat-rrr/` | The Dutch programs INTRO.EXE, RRRMENU.EXE, RRR.EXE and REKEN.EXE. Unmodified copy (git subtree, with its history) of <https://github.com/NL-Retro-Decomps/redcat-rrr>, revision `3cc76798f22f168dd9f83384f2e5ca70ee2591ff`, by the redcat-rrr contributors, MIT license (`redcat-rrr/LICENSE`). Its `docs/` describe the programs, the file formats and the evidence |
| `rrrm/` | RRRM.EXE, the menu of the German edition, decompiled for this port. Each function has its address. The file names are the original's own where its strings give them |
| `german/` | The comparison of the four German programs with the Dutch ones: `*.match.tsv` lists every function with its nearest Dutch one, `listings/` has the disassembly of every function that is not byte-equal, and of both MOTOR.EXE |

- [COVERAGE.md](COVERAGE.md): how much is covered and how it was checked
- [LLM_GUIDE.md](LLM_GUIDE.md): where to find what, for a person or an AI
- [MANIFEST.tsv](MANIFEST.tsv): size and SHA-256 of every file on both discs

## The small programs around the game

**MOTOR.EXE** (16-bit Watcom C; Dutch 19,194 bytes, German 17,658) starts the others one after another. Without `/DAVILEX` it only says how to start the game. It runs intro.exe, unless `/NI` is given, and then a loop: exit code 42 starts the menu, 40 a race (rrr.exe), 43 the exercise (reken.exe), and 255 ends. Any other number gives "Motor error". The Dutch one looks for the CD first and gives rrrmenu.exe `/1` the first time, for the question for a name. The German one has no CD messages and starts rrrm.exe instead, with `/MENU` after a race or exercise. The port plays this loop in `source/engine/engine.js`. Listings: `german/listings/MOTOR-*.lst`.

**OVERZICH.EXE** (16-bit Watcom C, 12,564 bytes, Dutch only) is for the teacher, outside the game. It asks for a file name and a pupil's name, reads the pupil files `*.SMD` and writes a text file: per pupil and exercise the date, groep, number of sums, number right and the percentage. The game's own Rapport shows the same files on the screen. Nothing in the game starts it. Not part of the port.

**DAVIVIEW.EXE** (118,046 bytes, "Davi-View 1.0") is Davilex's viewer for text files, the same one with other texts on the German disc. leesmij.bat and helpdesk.bat start it. It can print the text it shows. It is not specific to this game and not part of the port.

**install.exe** (the same size on both discs) is Davilex's DOS installer. It reads install.scr and install.lst, copies the files to `C:\DAVILEX\RCREKEN`, tests the sound card (SNDINST) and writes the start files: the game, without sound (`/NOSOUND /NOMUSIC`), sound settings (`/SETSOUND`), `/V` for VESA. INSTMIN, INSTNORM and INSTMAX.BAT copy without it. Autorun.exe and Setup.exe are ready-made Wise installers for Windows 3.1. They were identified, not decompiled.

DOS4GW.EXE, PMINFO.EXE, RMINFO.EXE and GMOUSE.COM are other companies' tools.

**rww.exe** (479,851 bytes, German disc) belongs to another game: "Redcats Wilder W…", the German *De Woeste Woordenbrij*. Its data is not on the disc and nothing starts it. It was not decompiled.

There is no Print command in the game: Rapport and Spielstand are screens. Neither edition has any code for controller vibration; the DOS joystick port cannot do it.
