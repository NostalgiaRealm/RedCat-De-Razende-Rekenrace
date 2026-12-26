/* pc.c: the PC the original programs run on. */
#ifndef PORT_PC_H
#define PORT_PC_H
#include "dospc.h"                      /* dospc_ms and dospc_wait, for smack.c */

struct pc_options {
    int seed;                           /* -1: the game's own */
    double race_fps;                    /* steps of the race a second; 0: not a race */
};
void pc_init(const struct pc_options *o);
void pc_files_init(void);

/* The race draws its own pictures between two steps (port/race/view.c). alpha 0: the step before, 1: this one */
struct pc_view { unsigned char *pixels; int w, h; int shift; };     /* shift: where row 0 of the original's view is */
extern struct pc_view (*pc_draw_view)(double alpha, int height);
extern void (*pc_race_step)(void);
#endif
