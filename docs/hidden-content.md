# Hidden and unused content

Found while decompiling. What still runs is under *Ontwikkelhulp en niet-uitgebracht materiaal* in the settings (cogwheel), off by default. Until a player turns it on there, the game looks and plays like the original. Races and exercises started from it are not saved; *Terug naar het gewone spel* starts the page again with the player's own save.

## Available in the port

| what | origin |
|---|---|
| Any of the 23 races, in any groep | the original reads world and stage from RRRIO.INF; the section writes them |
| Any exercise and groep | REKEN.EXE's switches `/M1` to `/M4` and `/G3` to `/G8` |
| Look at Brutus or Snitch during a race | F1, F2 and F3 in RRR.EXE |
| Sounds the race loads and never starts | `shot`, `to_m`, `rengine`, `crash1`, `crash2`, `big_expl`, `kick`, `boing`, `putbom`, `yippee` in its sound table |

`tropical.wav` is in the same list but is used: it is the winner film's music.

## Documented only

| what | why it is not offered |
|---|---|
| Sounds on the disc that no program names: SNDRCS `SHOT_M`, `TO`, `PING`, `EXPLO`, `KOOK`, `S_YIHA03`; Dutch RRRMSND `GELUID`; German RRRSND `REDCAT`, `RRR01`, `35`, `36`, `52` to `55`, `58`, `59` | takes and leftovers beside the ones in use. They are in the port's data packs |
| Picture `WACHT_M.PCX` (German RRRRCS) | the "one moment" picture of the Dutch menu, left behind |
| `/DEBUG` writes DEBUG.TXT; Ctrl + left Shift + F10 saves a screenshot as foto%d.pcx | helps programmers only. The header it needs, P0.PCX, is not on the discs |
| OK, JA and NEE buttons, a message box and a yes/no box in REKEN.EXE | no question uses them |
| A worked example in REKEN.EXE and an unused table of prizes | code without a caller; showing it would mean inventing the rest |
| Module (.MOD) player in all programs | library code; there is no module on the discs |
| RRRM.EXE: an older name question (0x1212c), a sliding change between worlds (0x167e2, 0x16957), animation routines (menuanim), saving of the sound card (0x10ebc), PLAY_INTRO (0x10696) and small helpers (0x10604, 0x1061f, 0x10650, 0x1066b, 0x1075f, 0x1087c, 0x10aad, 0x10cad, 0x10cd1, 0x10cf7, 0x1160d, 0x11671, 0x127aa, 0x1287a, 0x151c3 to 0x15276, 0x18deb) | nothing calls them. Read, and left out of the source |
| FINISH.WAV | the German menu asks for it at the closing film, but the disc does not have it. The film plays without it, as in the original |
| Dutch words in the German texts | leftovers of the translation, unchanged |
| rww.exe on the German disc | another game's program without its data ([more](../original-game-decompiled/README.md)) |

No developer menu, level selector, unfinished level or unused film was found.
