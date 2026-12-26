/* control.c: 0x1383c-0x139c0: how a player steers. CTRL.RRR holds the current player's, C#.SVE every player's. */
#include "rrrm.h"

struct control control;                 /* 0x64194 */
int joystick_ok;                        /* 0x564fc */

/* 0x1383c */
int load_control(char *name)
{
    if (check_file(name, "CTRL", 1))
        fatal_exit("%s(%d): %s while loading %s\n", "control.c", 42, error_text(error), name);
    return load_data(&control, name, "CTRL", 1, sizeof control);
}

/* 0x1389a */
int save_control(char *name)
{
    return save_data("CTRL", 1, &control, sizeof control, name);
}

/* 0x138e4 */
void init_control(void)
{
    joystick_ok = fg_initjoy(1) >= 0;
    if (!file_exists("CTRL.RRR")) {
        control.device = 0;
        control.calibrated = 0;
        control.unused08 = 1;
        control.keys[0] = 0x4b;
        control.keys[1] = 0x4d;
        control.keys[2] = 0x48;
        control.keys[3] = 0x50;
        control.keys[4] = 0x36;         /* PORT: see key_places in data.c */
        control.keys[5] = 0x1c;
        error = save_control("CTRL.RRR");
        if (error)
            fatal_exit("%s(%d): %s while writing %s", "control.c", 77, error_text(error), "CTRL.RRR");
    } else {
        error = load_control("CTRL.RRR");
        if (error)
            fatal_exit("%s(%d): %s while reading %s", "control.c", 81, error_text(error), "CTRL.RRR");
    }
}
