# Evidence, 26 December 2026

| File | What it is |
| --- | --- |
| `files-dutch.sha256`, `files-german.sha256` | every file on both discs |
| `archives-compared.txt` | entries of the .IND/.IMG archives per edition, and which German entries are identical to Dutch ones. The last line is total and identical bytes |
| `compare-archives.py` | made that list: `python3 -I compare-archives.py DUTCH_FILES GERMAN_FILES` |
| `run-original.sh` | runs an original in DOSBox Staging, silently and on a virtual display, with keys, clicks and pictures as steps |
| `original-screens/` | pictures it made, `nl-` and `de-` |

Example, about 40 seconds:

    ARGS=/NI ./run-original.sh DUTCH_FILES nl /new/work/dir 81 wait:5 type:pip key:Return wait:2 key:Escape wait:2 shot:menu key:s wait:9 key:space wait:7 shot:race

- The menus ignore keys while their welcome speech plays. Escape stops it.
- `/NI` skips the Dutch opening film. The German edition still played it: press Escape first.
- `CMD="REKEN /DAVILEX M1"` starts one exercise (M1 to M4), `CMD="RRR /DAVILEX /DEBUG"` a race.
- Checked while a run was going: DOSBox had no stream on the real sound server.
- The unpacked disc is only read. The German image needs its 2352-byte sectors reduced to 2048 bytes first, see the specification.
- Pictures are of 640x480 at 40,000 cycles. They are reference pictures, not a complete list of screens, and no race was played to the finish.
