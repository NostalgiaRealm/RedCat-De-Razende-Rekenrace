/* What the port adds to the original source, for every file of it (port/patches/). */
#ifndef PORT_ORIGINAL_H
#define PORT_ORIGINAL_H
void pc_may_skip(void);                             /* pc.c: Esc ends what is going on now */
void pc_asks(int what);                             /* pc.c: it waits for: 0 a key to steer with, 1 the joystick, 2 Enter */
void pc_race_view(void);                            /* port/race/view.c: the race draws pictures between its steps */
int  pc_button_areas(short (*area)[5], int room);   /* rcbutton.c */
int  pc_more_areas(short (*area)[5], int room);     /* fm2.c and module3.c */
#endif
