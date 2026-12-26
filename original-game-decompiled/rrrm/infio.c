/* infio.c: 0x14ec7-0x15276: RRRIO.INF, and which part of a world comes next. The functions that walk through the races
   of a world (0x151c3-0x15275) are not called; race_tracks is only used by them. */
#include "rrrm.h"

struct overdracht overdracht;           /* 0x64778 */

/* 0x14ec7 */
void default_overdracht(void)
{
    memset(&overdracht.joy, 0, sizeof overdracht.joy);
    overdracht.version = 3;
    overdracht.damage = 100;
    overdracht.boosts = 5;
    overdracht.rockets = 10;
    overdracht.stage = 0;
    overdracht.fuel = 75;
    overdracht.unused1c = 2;
    overdracht.groep = 6;
    overdracht.world = 0;
    overdracht.sound = 3;
    overdracht.joystick = 0;
    overdracht.joy_boost = 1;
    overdracht.joy_rocket = 2;
    overdracht.keys[0] = 0x1c;
    overdracht.keys[1] = 0x36;
    overdracht.keys[2] = 0x4b;
    overdracht.keys[3] = 0x4d;
    overdracht.keys[4] = 0x48;
    overdracht.keys[5] = 0x50;
    overdracht.names[0][0] = 0;
    overdracht.race_done = 0;
    overdracht.start_order[0] = 0;
    overdracht.start_order[1] = 2;
    overdracht.start_order[2] = 4;
    overdracht.waypoints[0] = overdracht.waypoints[1] = overdracht.waypoints[2] = 0;
    overdracht.points[0] = overdracht.points[1] = overdracht.points[2] = 0;
}

/* 0x1502d */
void write_overdracht(void)
{
    FILE *f = fopen("RRRIO.INF", "wb");
    int n;

    if (f == NULL)
        fatal_exit("%s(%d), unable to write %s", "infio.c", 130, "RRRIO.INF");
    n = fwrite(&overdracht, 1, sizeof overdracht, f);
    if (fclose(f))
        fatal_exit("%s(%d), unable to close file %s", "infio.c", 134, "RRRIO.INF");
    if (n != sizeof overdracht)
        fatal_exit("%s(%d), error while writing file %s, %d of %d", "infio.c", 137, "RRRIO.INF", n, (int)sizeof overdracht);
}

/* 0x150d0 */
int read_overdracht(void)
{
    FILE *f = fopen("RRRIO.INF", "rb");
    int n;

    if (f) {
        n = fread(&overdracht, 1, sizeof overdracht, f);
        if (fclose(f))
            fatal_exit("%s(%d), unable to close file %s", "infio.c", 152, "RRRIO.INF");
        if (n == sizeof overdracht && overdracht.version == 3)
            return 1;
    }
    default_overdracht();
    write_overdracht();
    return 0;
}

/* 0x15159: the stage after this one, -1 if the world is finished. Class 3 has no fourth part */
int next_module(int world, int groep)
{
    int stage = overdracht.stage;

    if (!overdracht.race_done && stage > 0)
        return stage;
    do
        stage++;
    while (stage <= 4 && world_modules[world][stage - 1] == 0);
    if (stage < 1 || stage > 4)
        return -1;
    if (stage == 4 && groep == 3)
        return 3;
    return stage;
}
