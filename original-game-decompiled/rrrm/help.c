/* help.c: 0x15c5c-0x15e4f: the spoken help of a screen: grey, and one part lit up at a time. */
#include "rrrm.h"

static int key_down(void)
{
    return KEYISPRESSED(1) || KEYISPRESSED(0x1c) || KEYISPRESSED(0x39);
}

/* 0x15cef. Without sound there is no help */
void show_help(struct help *h, int sound)
{
    int mouse = mouse_on;

    if (mouse)
        SET_MOUSE_OFF();
    xvga_store_screen();
    if (sound) {
        grey_screen();
        xvga_do_screen_update();
        wait_speech();
        while (!(h->anim == -1 && h->step == -1 && h->x == -1 && h->y == -1 && h->sample == -1)) {     /* 0x15cbf */
            play(h->sample);
            if (h->anim < 0)
                restore_area(h->x, h->y, h->w, h->h);
            else
                draw_anim(h->anim, h->step, h->x, h->y);
            while (!check_track(0) && !key_down())
                pc_may_skip();
            if (key_down()) {
                while (key_down())
                    ;
                stop_speech();
                break;
            }
            grey_screen();
            xvga_do_screen_update();
            h++;
        }
        stop_speech();
    }
    xvga_restore_screen();
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
    EMPTY_KEY_BUFFER();
}
