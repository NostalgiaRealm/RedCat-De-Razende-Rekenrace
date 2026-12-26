/* m_bedien.c: 0x18d7d-0x19fd4: keyboard or joystick, and its keys and buttons. */
#include "rrrm.h"

#define LEVER_X 0x1b6
#define LEVER_Y 0x94

/* 0x18d7d, 0x18da4 */
static void lever_to_keyboard(void)
{
    int i;

    for (i = 0; i < 12; i++)
        draw_anim(33, i, LEVER_X, LEVER_Y);
}

static void lever_to_joystick(void)
{
    int i;

    for (i = 11; i >= 0; i--)
        draw_anim(33, i, LEVER_X, LEVER_Y);
}

static void restore(struct area *a)
{
    restore_area(a->x, a->y, a->w, a->h);
}

/* 0x18dcd */
static void clear_message(void)
{
    restore(message_place);
}

/* 0x18ec2 */
static void show_message(char *fmt, ...)
{
    struct font old = get_font();
    int mouse = mouse_on;
    char s[256];
    va_list args;

    va_start(args, fmt);
    _vsnprintf(s, 256, fmt, args);
    va_end(args);
    if (mouse)
        SET_MOUSE_OFF();
    set_font(coloured(FONT_23, 0xfc, 0xff, 0xfd, 0xfe));
    clear_message();
    screen_print_at(FONT_23, message_place->x, message_place->y, "%s", s);
    if (mouse)
        SET_MOUSE_ON();
    set_font(old);
}

/* 0x18fd5 */
static int key_index(int key)
{
    int i;

    for (i = 0; i < 46; i++)
        if (key_names[i].key == key)
            return i;
    return 0;
}

/* 0x18ffa, 0x1902e */
static void keys_from_control(void)
{
    int i;

    for (i = 0; i < 6; i++)
        key_places[i].key = control.keys[i];
}

static void keys_to_control(void)
{
    int i;

    for (i = 0; i < 6; i++)
        control.keys[i] = key_places[i].key;
}

/* 0x19084 */
static int key_in_use(int key)
{
    int i;

    for (i = 0; i < 6; i++)
        if (key_places[i].key == key)
            return i;
    return -1;
}

static struct font small_font(void)
{
    struct font f = fonts[FONT_SMALL];

    f.fg = 0xfc;
    f.bk = 0;
    shade_font(&f, 0);
    return f;
}

/* 0x190d9 */
static void draw_keys(void)
{
    struct font old = get_font();
    int mouse = mouse_on, i;

    set_font(small_font());
    if (mouse)
        SET_MOUSE_OFF();
    for (i = 0; i < 6; i++)
        buffer_print(key_places[i].x, key_places[i].y, "%-7s", key_names[key_index(key_places[i].key)].name);
    if (mouse)
        SET_MOUSE_ON();
    set_font(old);
}

/* 0x191d6 */
static void clear_keys(void)
{
    int i;

    clear_message();
    for (i = 0; i < 6; i++)
        restore_area(key_places[i].x, key_places[i].y, key_places[i].w, key_places[i].h);
}

/* 0x19215 */
static void draw_keyboard(void)
{
    clear_message();
    buffer_draw_anim(32, 1, 0xd, 0x81);
    draw_keys();
    buffer_draw_button(bediening_buttons[4], 0);
    xvga_do_screen_update();
    xvga_store_screen();
}

/* 0x19266: the next key from key_names, or 1 for Esc */
static int wait_key(void)
{
    int i;

    for (;;) {
        poll();
#ifdef PORT
        pc_asks(0);
#endif
        if (KEYISPRESSED(1)) {
            while (KEYISPRESSED(1))
                ;
            return 1;
        }
        for (i = 1; i < 46; i++)
            if (KEYISPRESSED(key_names[i].key)) {
                while (KEYISPRESSED(key_names[i].key))
                    ;
                return key_names[i].key;
            }
    }
}

/* 0x192c5 */
static void define_keys(void)
{
    int mouse = mouse_on, i, key;

    if (mouse)
        SET_MOUSE_OFF();
    for (i = 0; i < 6; i++)             /* 0x190b2 */
        key_places[i].key = -1;
    for (i = 0; i < 6;) {
        draw_keys();
        xvga_do_screen_update();
        show_message("%s %s", "Dr\201cke eine Taste f\201r: ", key_places[i].name);
        key = wait_key();
        if (key == 1) {
            play(1);
            keys_from_control();
            break;
        }
        play(3);
        if (key_in_use(key) >= 0) {
            clear_message();
            clear_keys();
            wait_speech();
            SET_MOUSE_ON();
            warning("Diese Taste, <%s>, wurde eher definiert. W\204hle eine andere Taste.", key_names[key_index(key)].name);
            SET_MOUSE_OFF();
            continue;
        }
        key_places[i++].key = key;
    }
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x193d1 */
static void draw_joy_names(int boost, int rocket)
{
    struct font old;
    int mouse = mouse_on;

    if (boost < 1 || boost > 2 || rocket < 1 || rocket > 2)
        return;
    old = get_font();
    set_font(small_font());
    if (mouse)
        SET_MOUSE_OFF();
    buffer_print(joy_places[boost - 1].x, joy_places[boost - 1].y, "%-8s", "SPRINGEN");
    buffer_print(joy_places[rocket - 1].x, joy_places[rocket - 1].y, "%-8s", "SCHIE\341EN");
    if (mouse)
        SET_MOUSE_ON();
    set_font(old);
}

/* 0x1950c */
static void clear_joy_names(void)
{
    clear_message();
    restore(&joy_places[0]);
    restore(&joy_places[1]);
}

/* 0x1954b: 1 left, 2 up, 4 right, 8 down, 0x10 and 0x20 the buttons */
static int joy_state(int x, int y, int cx, int cy)
{
    int r = 0;

    if (x < cx && cx - x >> 1 > 10)
        r |= 1;
    if (cx < x && x - cx >> 1 > 10)
        r |= 4;
    if (y < cy && cy - y >> 1 > 10)
        r |= 2;
    if (cy < y && y - cy >> 1 > 10)
        r |= 8;
    if (fg_button(1) & 1)
        r |= 0x10;
    if (fg_button(1) & 2)
        r |= 0x20;
    return r;
}

/* 0x195d0 */
static void draw_lights(int state)
{
    buffer_draw_anim(31, (state & 1) != 0, 0x6c, 0x136);
    buffer_draw_anim(31, (state & 2) != 0, 0xad, 0xf9);
    buffer_draw_anim(31, (state & 4) != 0, 0xee, 0x136);
    buffer_draw_anim(31, (state & 8) != 0, 0xad, 0x174);
    buffer_draw_anim(31, (state & 0x10) != 0, 0x54, 0x98);
    buffer_draw_anim(31, (state & 0x20) != 0, 0xfe, 0x98);
    xvga_do_screen_update();
}

/* 0x19698 */
static void draw_joystick(void)
{
    clear_message();
    buffer_draw_anim(32, 0, 0xd, 0x81);
    if (control.calibrated == 1)
        draw_joy_names(control.joy_boost, control.joy_rocket);
    else
        draw_joy_names(0, 0);
    buffer_draw_button(bediening_buttons[4], 0);
    draw_lights(0);
    xvga_store_screen();
    show_message(control.calibrated == 1 ? "Joystick 1 ist eingestellt." : "Joystick 1 ist noch nicht eingestellt.");
}

/* 0x19755: the joystick's button, or 3 for Esc */
static int joy_button(void)
{
    int b;

    if (KEYISPRESSED(1))
        return 3;
    b = fg_button(1);
    return b & 1 ? 1 : b & 2 ? 2 : 0;
}

/* 0x197a0 */
static void wait_joy_up(void)
{
    while (KEYISPRESSED(1) || fg_button(1) & 3)
        poll();
}

/* one question of the calibration: the button that ended it, and where the stick was */
static int ask_joy(char *message, int *x, int *y, int *cx, int *cy)
{
    int button;

    show_message(message);
    do {
        poll();
#ifdef PORT
        pc_asks(1);
#endif
        *x = fg_getxjoy(1);
        *y = fg_getyjoy(1);
        if (cx == x)
            draw_lights(joy_state(*x, *y, *x, *y));
        else
            draw_lights(joy_state(*x, *y, *cx, *cy));
    } while ((button = joy_button()) == 0);
    play(3);
    draw_lights(joy_state(*x, *y, *cx, *cy));
    wait_joy_up();
    return button;
}

/* 0x197c3 */
static void calibrate(void)
{
    int mouse = mouse_on;
    int x, y, cx, cy, b;

    if (save_control("CJS.TMP")) {
        warning("Er kan niet gecalibreerd worden. Er is niet genoeg schijfgeheugen beschikbaar.");
        return;
    }
    if (mouse)
        SET_MOUSE_OFF();
    draw_lights(0);
    b = ask_joy("Zentriere den Joystick und dr\201cke auf einen Knopf.", &cx, &cy, &cx, &cy);
    if (b != 3) {
        b = ask_joy("Halte den Joystick LINKS OBEN und dr\201cke auf einen Knopf.", &x, &y, &cx, &cy);
        control.x1 = (x + cx) / 2;
        control.y1 = (y + cy) / 2;
    }
    if (b != 3) {
        b = ask_joy("Halte den Joystick RECHTS UNTEN und dr\201cke auf einen Knopf.", &x, &y, &cx, &cy);
        control.x2 = (x + cx) / 2;
        control.y2 = (y + cy) / 2;
    }
    if (b != 3) {
        draw_lights(0);
        b = ask_joy("Selektiere einen Knopf f\201r SPRINGEN.", &x, &y, &cx, &cy);
    }
    if (b == 3)
        load_control("CJS.TMP");
    else {
        control.joy_rocket = (b == 1) + 1;
        control.joy_boost = b;
        draw_lights(0);
        control.calibrated = 1;
        clear_message();
    }
    remove("CJS.TMP");
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x19aa1 */
static void open_control(void)
{
    int mouse = mouse_on, i;

    error = use_anims(anims_bediening);
    if (error)
        fatal_exit("%s(%d) : bediening_cfg error detected : %s\n", "m_bedien.c", 849, error_text(error));
    if (mouse)
        SET_MOUSE_OFF();
    show_picture("BEDIEN.PCX");
    init_mem_button(bediening_buttons);
    for (i = 0; i < 6; i++)
        draw_button(bediening_buttons[i], 0);
    xvga_store_screen();
    if (control.device == 1 && !joystick_ok)
        control.device = 0;
    if (control.device == 0) {
        draw_button(bediening_buttons[2], 1);
        draw_keyboard();
        draw_anim(33, 11, LEVER_X, LEVER_Y);
    }
    if (control.device == 1) {
        draw_button(bediening_buttons[3], 1);
        draw_joystick();
        draw_anim(33, 0, LEVER_X, LEVER_Y);
    }
    if (mouse)
        SET_MOUSE_ON();
    open_menu(bediening_buttons);
}

/* 0x19c15 */
int control_screen(void)
{
    int code, cancelled = 0, done = 0;

    if (save_control("MB.TMP")) {
        warning("De bediening kan niet ingesteld worden. Er is niet genoeg schijfgeheugen beschikbaar.");
        return 0;
    }
    keys_from_control();
    open_control();
    play(0x1e);
    while (!done) {
        code = read_keys(bediening_keys, 6);
        switch (code) {
        case KEY_ENTER:
        case 0:                         /* OK */
            play(1);
            draw_button(bediening_buttons[0], 1);
            wait_key_up(bediening_keys, code);
            if (control.device == 1 && control.calibrated != 1) {
                clear_joy_names();
                warning("Joystick 1 ist nicht eingestellt.");
                draw_joystick();
                EMPTY_KEY_BUFFER();
                ACTIVATE_BUTTONS(bediening_buttons);
                draw_button(bediening_buttons[0], 0);
                break;
            }
            wait_speech();
            play(control.device == 1 ? 0x20 : 0x1f);
            wait_speech();
            if (control.device != 1)
                keys_to_control();
            done = 1;
            break;
        case KEY_ESC:
        case 1:
            play(1);
            draw_button(bediening_buttons[1], 1);
            wait_key_up(bediening_keys, code);
            cancelled = 1;
            done = 1;
            break;
        case 2:                         /* keyboard */
            play(2);
            if (control.device != 0) {
                draw_button(bediening_buttons[2], 1);
                draw_button(bediening_buttons[3], 0);
                control.device = 0;
                clear_joy_names();
                draw_keyboard();
                lever_to_keyboard();
            }
            wait_key_up(bediening_keys, code);
            break;
        case 3:                         /* joystick */
            play(2);
            if (joystick_ok && control.device != 1) {
                draw_button(bediening_buttons[2], 0);
                draw_button(bediening_buttons[3], 1);
                control.device = 1;
                clear_keys();
                draw_joystick();
                lever_to_joystick();
            }
            wait_key_up(bediening_keys, code);
            break;
        case 4:                         /* again */
            play(1);
            draw_button(bediening_buttons[4], 1);
            wait_key_up(bediening_keys, code);
            if (control.device == 0) {
                define_keys();
                draw_keyboard();
            } else if (control.device == 1) {
                calibrate();
                draw_joystick();
            }
            ACTIVATE_BUTTONS(bediening_buttons);
            draw_button(bediening_buttons[4], 0);
            break;
        case 5:
            play(1);
            draw_button(bediening_buttons[5], 1);
            wait_key_up(bediening_keys, code);
            if (control.device == 1)
                clear_joy_names();
            else
                clear_keys();
            show_help(bediening_help, options.sound != 2);
            if (control.device == 1)
                draw_joystick();
            else
                draw_keyboard();
            draw_button(bediening_buttons[5], 0);
            break;
        }
    }
    close_menu();
    if (cancelled)
        load_control("MB.TMP");
    /* PORT: the original removes the temporary file only after "Abbrechen" */
    remove("MB.TMP");
    save_control("CTRL.RRR");
    return 1;
}
