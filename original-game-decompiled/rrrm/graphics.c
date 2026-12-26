/* graphics.c: 0x101be-0x10cad: the screen, the keys and pictures. */
#include "rrrm.h"

static int screenshot_number = 1;       /* 0x55c80 */
static int no_key_wait;                 /* 0x55c84 */
int smack_flags;                        /* 0x55c88: only the unused film functions read it */
int mouse_ok;                           /* 0x55c8c */
int error;                              /* 0x63ffc */

/* 0x101be: Ctrl + left Shift + F10 writes the screen to Foto####.PCX. The port has no use for it */
static int screenshot(void)
{
    int mouse = mouse_on;
    char name[144];

    if (!KEYISPRESSED(0x1d) || !KEYISPRESSED(0x2a) || !KEYISPRESSED(0x44))
        return 0;
#ifndef PORT
    if (mouse)
        SET_MOUSE_OFF();
    _snprintf(name, 144, "Foto%#4.4d.PCX", screenshot_number++ % 10000);
    save_pcx_file(name);
    if (mouse)
        SET_MOUSE_ON();
#endif
    while (KEYISPRESSED(0x1d) || KEYISPRESSED(0x2a) || KEYISPRESSED(0x44))
        poll();
    poll();
    EMPTY_KEY_BUFFER();
    return 0;
}

/* 0x1028b */
int set_key_wait(int no_wait)
{
    no_key_wait = no_wait < 0 ? 0 : no_wait > 1 ? 1 : no_wait;
    return no_key_wait;
}

/* 0x102a3: wait until the key of this answer of read_keys is up */
int wait_key_up(short *keys, int code)
{
    int i;

    if (code >= 0) {
        while (KEYISPRESSED(keys[code]))
            poll();
        return 0;
    }
    for (i = 0; i < 14; i++)
        if (code == special_keys[i].code) {
            do
                poll();
            while (KEYISPRESSED(special_keys[i].key));
            return 0;
        }
    return i;
}

/* 0x10302: the special key that is down (below 0), the index in keys, or n for none */
int read_keys(short *keys, int n)
{
    int i;

    poll();
    for (i = 0; i < 14; i++)
        if (KEYISPRESSED(special_keys[i].key)) {
            if (!no_key_wait)
                wait_key_up(keys, special_keys[i].code);
            return special_keys[i].code;
        }
    for (i = 0; i < n; i++)
        if (KEYISPRESSED(keys[i])) {
            if (!no_key_wait)
                wait_key_up(keys, i);
            return i;
        }
    screenshot();
    return n;
}

/* 0x10388 */
void close_menu(void)
{
    debugmsg("CLOSING MENU * :\n");
    fade_out();
    disable_mem_images(anim_base);
    RESET_ANIM_BASE();
    DEACTIVATE_BUTTONS();
    poll();
    EMPTY_KEY_BUFFER();
    debugmsg("\t* CLOSED BEFORE SOUND\n");
    wait_speech();
    debugmsg("\t* CLOSED MENU\n");
}

/* 0x103de */
void init_video(int argc, char **argv, int driver)
{
    fg_initpm();
    if (driver)
        set_fg_driver(1);
    fg_vbinit();
    set_fg_video_mode(25);
}

/* 0x10409 */
void init_screen(void)
{
    INIT_XVGA_LIB(640, 480);
    xvga_set_palette(xvga_lib_pal, 256, 0);
    xvga_clear_screen(0);
    xvga_do_screen_update();
    TOGGLE_MSG_COLORS(0);
}

/* 0x10443 */
void init_pictures(void)
{
    error = init_menu_anims();
    if (error)
        fatal_exit("%s(%d) : animation error detected : %s\n", "graphics.c", 82, error_text(error));
    error = use_anims(anims_mouse);
    if (error)
        fatal_exit("%s(%d) : mouse_cfg error detected : %s\n", "graphics.c", 85, error_text(error));
    RESET_ANIM_BASE();
    init_smack();
}

/* 0x104a4 */
void init_mouse(void)
{
    disable_vb();
    mouse_ok = fg_mouseini() >= 0;
    enable_vb();
    if (arguments[ARG_M].given || !mouse_ok) {
        debugmsg("\t* MOUSE  DISABLED\n");
        mouse_ok = 0;
        set_fg_mouse(0);
        return;
    }
    disable_vb();
    SET_MOUSE_ANIM(0);
    /* 0x212d8(0): Fastgraph's own pointer off */
    set_mouse_hotspot(5, 11);
    enable_vb();
    debugmsg("\t* MOUSE  INSTALLED\n");
}

/* 0x10532: the palette stays black until the menu fades in */
void show_picture(char *name)
{
    memset(xvga_lib_pal, 0, 768);
    xvga_set_palette(xvga_lib_pal, 256, 0);
    xvga_clear_screen(0);
    xvga_do_screen_update();
    if (load_pcx_file(name, 11))
        fatal_exit("%s(%d) : error opening pcx <%s>\n", "graphics.c", 128, name);
}

/* 0x10591 */
void load_picture(char *name)
{
    if (load_pcx_file(name, 15))
        fatal_exit("%s(%d) : error opening pcx <%s>\n", "graphics.c", 138, name);
}

/* 0x105be */
void fade_in_picture(char *name)
{
    show_picture(name);
    FADE_IN(xvga_lib_pal, 256, 10);
}

/* 0x105e0 */
void fade_out(void)
{
    FADE_AWAY(xvga_lib_pal, 256, 10);
    xvga_clear_screen(0);
    xvga_do_screen_update();
}

/* 0x10857 */
int check_frame(int n, char *file, int line)
{
    if (n < 0 || n > max_mem_image_ptr)
        fatal_exit("%s(%d) : illegal frame image.", file, line);
    return n;
}

static struct frame *frame_of(int anim, int step)
{
    return &xvga_mem_images[check_frame(xvga_anims[anim].steps[step].frame, "graphics.c", 0x138)];
}

/* 0x10968 */
void draw_anim(int anim, int step, int x, int y)
{
    int mouse = mouse_on;
    struct frame *f = frame_of(anim, step);

    if (mouse)
        SET_MOUSE_OFF();
    blt_char(xvga_screen, f->img, x, y, f->w, f->h);
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x10a11: only in the buffer; xvga_do_screen_update shows it */
void buffer_draw_anim(int anim, int step, int x, int y)
{
    int mouse = mouse_on;
    struct frame *f = frame_of(anim, step);

    if (mouse)
        SET_MOUSE_OFF();
    buffer_blt_char(xvga_screen, f->img, x, y, f->w, f->h);
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x10aad: put the background back under a picture. Nothing calls it */
void restore_anim(int anim, int step, int x, int y)
{
    struct frame *f = frame_of(anim, step);
    int mouse = mouse_on;

    if (mouse)
        SET_MOUSE_OFF();
    restore_area(x, y, f->w, f->h);
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x10b22 */
void buffer_print(int x, int y, char *fmt, ...)
{
    char s[256];
    va_list args;

    va_start(args, fmt);
    _vsnprintf(s, 256, fmt, args);
    va_end(args);
    buffer_printf(xvga_screen, scr_x_size, scr_y_size, x, y, "%s", s);
}

/* 0x10b97 */
void draw_button(struct button b, int state)
{
    if ((short)b.used != 1)
        draw_anim((short)b.used, b.anim + state, b.x1, b.y1);
}

/* 0x10bc5 */
void buffer_draw_button(struct button b, int state)
{
    if ((short)b.used != 1)
        buffer_draw_anim((short)b.used, b.anim + state, b.x1, b.y1);
}

/* 0x10bef */
void restore_area(int x, int y, int w, int h)
{
    int mouse = mouse_on;

    if (mouse)
        SET_MOUSE_OFF();
    restore_blt_char(x, y, w, h);
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x10c27, and again at 0x15c5c in help.c: black dots over the screen, like a chessboard */
void grey_screen(void)
{
    int x, y;

    for (y = 0; y < scr_y_size; y += 2)
        for (x = 0; x < scr_x_size; x += 2) {
            xvga_screen[scr_x_size * y + x] = 0;
            xvga_screen[scr_x_size * (y + 1) + x + 1] = 0;
        }
}

/* the end of every screen's opening (0x163c0, 0x16d30, 0x17286...): out of the dark, and its buttons work */
void open_menu(struct button *buttons)
{
    FADE_IN(xvga_lib_pal, 256, 10);
    EMPTY_KEY_BUFFER();
    ACTIVATE_BUTTONS(buttons);
}
