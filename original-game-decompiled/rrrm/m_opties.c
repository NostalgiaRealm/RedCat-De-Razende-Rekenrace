/* m_opties.c: 0x19fd4-0x1a42c: class and sound. */
#include "rrrm.h"

/* 0x19fd4 */
static void next_sound(void)
{
    options.sound = (options.sound + 4) % 3;
    draw_button(opties_buttons[9], options.sound);
}

/* 0x1a071 */
static void set_groep(int groep)
{
    if (groep < 0 || groep > 5)
        fatal_exit("%s(%d) : graad %d is incorrect", "m_opties.c", 182, groep);
    draw_button(opties_buttons[options.groep + 3], 0);
    options.groep = groep;
    draw_button(opties_buttons[groep + 3], 1);
}

/* 0x1a005 */
static void next_groep(void)
{
    set_groep((options.groep + 7) % 6);
}

/* 0x1a0c1 */
static void open_options(void)
{
    int mouse = mouse_on, i;

    error = use_anims(anims_opties);
    if (error)
        fatal_exit("%s(%d) : opties_cfg error detected : %s\n", "m_opties.c", 198, error_text(error));
    if (mouse)
        SET_MOUSE_OFF();
    show_picture("OPTIES.PCX");
    init_mem_button(opties_buttons);
    for (i = 0; i < 10; i++)
        draw_button(opties_buttons[i], 0);
    set_groep(options.groep);
    options.sound--;
    next_sound();
    xvga_store_screen();
    if (mouse)
        SET_MOUSE_ON();
    open_menu(opties_buttons);
}

/* 0x1a1c8 */
int options_screen(void)
{
    int code, cancelled = 0, done = 0;

    if (save_options("OPT.TMP")) {
        disk_full();
        return 0;
    }
    open_options();
    play(0x12);
    while (!done) {
        code = read_keys(opties_keys, 11);
        switch (code) {
        case KEY_ENTER:
        case 0:
            play(1);
            draw_button(opties_buttons[0], 1);
            wait_key_up(opties_keys, code);
            done = 1;
            break;
        case KEY_ESC:
        case 1:
            play(1);
            draw_button(opties_buttons[1], 1);
            wait_key_up(opties_keys, code);
            cancelled = 1;
            done = 1;
            break;
        case 2:                         /* the help lights up the chosen class and sound */
            play(1);
            draw_button(opties_buttons[2], 1);
            wait_key_up(opties_keys, code);
            opties_help[0].step = options.groep * 2 + 1;
            opties_help[0].x = opties_buttons[options.groep + 3].x1;
            opties_help[0].y = opties_buttons[options.groep + 3].y1;
            opties_help[1].step = options.sound;
            show_help(opties_help, options.sound != 2);
            draw_button(opties_buttons[2], 0);
            break;
        case 3: case 4: case 5: case 6: case 7: case 8:
            play(2);
            set_groep(code - 3);
            wait_key_up(opties_keys, code);
            break;
        case 9:
            play(2);
            next_sound();
            wait_key_up(opties_keys, code);
            break;
        case 10:
            play(2);
            next_groep();
            wait_key_up(opties_keys, code);
            break;
        }
    }
    close_menu();
    if (cancelled)
        load_options("OPT.TMP");
    remove("OPT.TMP");
    save_options("OPTIE.RRR");
    return !cancelled;
}
