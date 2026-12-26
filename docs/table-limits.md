# Fixed tables

Both editions have the same content and no updates or add-ons, so no number can be chosen that was not there when the tables were made. The German menu keeps ten players where the Dutch one asks for a name.

| what a player can choose | how many | highest number |
|---|---|---|
| world | 6 | 5 |
| stage of a world | 5 | 4 |
| race (`stage_table` gives the map) | 23 | 22 |
| racer | 3 | 2 (objects 0, 2, 4) |
| groep | 3 to 8 | index 5 |
| exercise | 4 | 3 |
| names on the Dutch list | 4 | 3 |
| German players | 10 | 9 |
| high scores | 10 | 9 |

`tools/check-tables.py` starts every race, every exercise in every groep, and both menus with full lists and the longest names, in a build that stops at any access outside a table (AddressSanitizer and UndefinedBehaviorSanitizer)..

| table, place | address | rows | highest index | bound | result |
|---|---|---|---|---|---|
| `track_maps`, `track_imgs`, `racer_top_speeds`, map.c | 0x57a60, 0x57abc, 0x57b18 (RRR.EXE) | 23 | 22 | none | fits |
| `stage_table`, rrrio.c | 0x57b8c | 6 x 5 | 5, 4 | `i <= 4` | fits |
| `module_table`, rrrio.c | 0x57c30 | 6 x 4 | 5, 3 | `i <= 4`, used with `i - 1` | fits |
| `world_names` | 0x57c18 | 6 | 5 | none | fits |
| `xvga_objects`, `bodies`, heap.c | 0x6cbf0 | 306 | 305 | `get_free_object` gives -1 when full, callers check it | fits. `free_object` would accept 306; nothing passes it |
| `order`, order.c | 0x6fc6c | 306 | 305 | loop | fits |
| `waypoint0`, `2`, `4`, init.c | 0x70f94 and on | 150 | 94 seen in the comparison of all races | `check_waypoint_nr` | fits |
| `turn_tbl`, `merge_tbl`, `sin_tbl`, `cos_tbl` | 0x71de0 and on | 32 | 31 | mask | fits |
| `snd_filenames`, `snd_fx2`, main.c | 0x55e58, 0x6c980 | 34 | 33 | none | fits |
| `high`, hiscore.c | 0x753b0 | 10, names of 30 | 9 | loop | fits; the name question stops earlier |
| names in RRRIO.INF, rrrmenu/naam.c | - | 4 of 100 | 3 | loop | **a fifth name moved the fourth over `race_done` and what follows.** Corrected |
| cards of Memory, module3.c | 0x56878 | 100 x 100 | 15 | **none for a click below the last row** | ended the program. Corrected |
| help of Memory, module3.c | 0x566c8 | 2 cards | **2** | none | copied three of two cards. Corrected |
| help of Grote getallenspel, module4.c | - | screen of 640 x 480 | - | none | wrote about 99,000 bytes past it. Corrected |
| `m1`, `m3`, `m4` tables per groep, module1.c to 4.c | 0x4539c and on | 6 | 5 | the menus give 3 to 8 only | fits |
| `last_choice_track`, rrrmenu/main.c | 0x521c0 | 2 | 0 used; the test would allow 4 | `track < 4` | fits |
| graph of the report, rapport.c | - | 300 pixels | more results than pixels | `x <= 300` | fits; later results fall off, as in the original |
| `slots`, `scores`, rrrm/slot.c, score.c | RRRM.EXE | 10, 11 | 9, 10 | loops | fits |
| German files, fileio.c | 0x1174a | - | - | **trusted the size in the file** | bounded |

The port's own buffers: names and paths from the page are cut to their field, and pack files are checked against length and hash before use.
