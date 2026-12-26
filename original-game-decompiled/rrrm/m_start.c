/* m_start.c: 0x171a0-0x18562: the notebook with the ten players: at the start of the game (NIEWSPLR.PCX, four buttons)
   and from the main menu, to change to another player. */
#include "rrrm.h"

static int selected;                    /* 0x56e20 */

/* 0x171a0, 0x172ff */
static void draw_row(int n)
{
    struct slot *s = &slots[check_slot(n, "m_start.c", 0)];
    int x = slot_places[n].x, y = slot_places[n].y;
    struct font old = get_font();

    if (n == selected)
        set_font(coloured(FONT_23, 0xfc, 0xff, 0xea, 0xee));
    else
        set_font(coloured(FONT_23, 0x8d, 0xff, 0x76, 0x7c));
    buffer_draw_anim(14, n == selected, x, y);
    if (s->used) {
        print_in(FONT_23, x + 5, y + 2, 0xa0, "%-23s", s->name);
        print_in(FONT_23, x + 0xaf, y + 2, 0xaf, "%-16s", racenames[s->world]);
        print_in(FONT_23, x + 0x168, y + 2, scr_x_size - 0x172, "%-2d", s->groep + 3);
    } else
        print_at(FONT_23, x + 5, y + 2, "L E E R");
    set_font(old);
}

/* 0x1745b */
static void select_row(int n)
{
    int mouse = mouse_on, before = selected;

    if (mouse)
        SET_MOUSE_OFF();
    selected = n;
    draw_row(before);
    draw_row(n);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x176fb */
static void draw_rows(void)
{
    int mouse = mouse_on, i;

    if (mouse)
        SET_MOUSE_OFF();
    for (i = 0; i < 10; i++)
        draw_row(i);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x1782a: a name for the player in this row; 0 if the question was cancelled */
static int name_player(int n)
{
    struct slot *s = &slots[check_slot(n, "m_start.c", 0)];
    char name[24];

    memset(name, 0, sizeof name);
    if (s->used)
        strncpy(name, s->name, 24);
    if (!ask_name(name, 16))
        return 0;
#ifdef PORT
    if (!name[0])                       /* the original makes a player without a name */
        return 0;
#endif
    strncpy(s->name, name, 24);
    if (!s->used) {
        s->world = 0;
        s->points[0] = 0;
        options.groep = 0;
        s->groep = 0;
        save_player(n);
    } else
        load_player(n);
    return 1;
}

/* 0x179c8, 0x17aa3 */
static void open_start(struct button *buttons)
{
    int i;

    error = use_anims(anims_start);
    if (error)
        fatal_exit("%s(%d) : start_cfg error detected : %s\n", "m_start.c", 380, error_text(error));
    show_picture("NIEWSPLR.PCX");
    init_mem_button(buttons);
    for (i = 0; i < 4; i++)
        draw_button(buttons[i], 0);
    xvga_store_screen();
    draw_rows();
    select_row(selected);
    open_menu(buttons);
    if (!mouse_ok) {
        warning("Die Maus wurde nicht gefunden. In LIESMICH.TXT ist beschrieben, wie du dieses Problem l\224sen kannst.");
        DO_USER_EXIT(255);
    }
}

/* the moves both screens know: -1 if this was none */
static int move(int code)
{
    switch (code) {
    case KEY_HOME: play(3); select_row(0); return 0;
    case KEY_END:  play(3); select_row(9); return 0;
    case KEY_UP:   play(3); select_row((selected + 9) % 10); return 0;
    case KEY_DOWN: play(3); select_row((selected + 1) % 10); return 0;
    }
    return -1;
}

/* a new player in the selected row */
static int create_player(void)
{
    if (!name_player(selected))
        return 0;
    draw_rows();
    select_row(selected);
    reset_player(selected);
    slots[check_slot(current_slot, "m_start.c", 0)].overdracht1c = 2;
#ifdef PORT
    save_player(selected);              /* reset_player clears the new player here, so its files must say so too */
#endif
    return 1;
}

static void choose_player(void)
{
    load_player(selected);
    current_slot = selected;
    strncpy(overdracht.names[0], slots[selected].name, 24);
    overdracht.unused08 = selected;
}

static void delete_row(struct button *buttons)
{
    if (!slots[check_slot(selected, "m_start.c", 0)].used) {
        play(3);
        return;
    }
    play(1);
    draw_button(buttons[1], 1);
    wait_key_up(start_keys, 1);
    wait_speech();
    play(0x47);
    if (ask_yes_no("M\224chtest du %s l\224schen?", slots[selected].name)) {
        delete_player(selected);
#ifdef PORT                             /* see open_main */
        save_slots();
#endif
        draw_rows();
        select_row(selected);
    }
    draw_button(buttons[1], 0);
}

/* 0x17b74: 1 when a player is chosen, 0 to stop */
int start_screen(int welcome)
{
    int code;

    selected = last_player();
    open_start(start_buttons);
    if (welcome)
        play(0x3f);
    for (;;) {
        code = read_keys(start_keys, 14);
        if (code >= 4 && code <= 13 && code - 4 == selected) {
            wait_key_up(start_keys, code);
            code = 2;
        }
        if (move(code) == 0) {
            wait_key_up(start_keys, code);
            continue;
        }
        switch (code) {
        case KEY_ESC:
        case 0:
            play(1);
            draw_button(start_buttons[0], 1);
            wait_key_up(start_keys, code);
            close_menu();
            return 0;
        case 1:
            delete_row(start_buttons);
            wait_key_up(start_keys, code);
            break;
        case KEY_ENTER:
        case 2:
            play(1);
            draw_button(start_buttons[2], 1);
            wait_key_up(start_keys, code);
            if (slots[check_slot(selected, "m_start.c", 0)].used) {
                close_menu();
                choose_player();
                intro_seen();
                return 1;
            }
            if (create_player()) {
                close_menu();
                intro_wanted();
                return 1;
            }
            draw_button(start_buttons[2], 0);
            break;
        case 3:
            play(1);
            draw_button(start_buttons[3], 1);
            wait_key_up(start_keys, code);
            show_help(start_help, options.sound != 2);
            draw_button(start_buttons[3], 0);
            break;
        default:
            if (code < 4 || code > 13)
                continue;
            play(2);
            select_row(code - 4);
            wait_key_up(start_keys, code);
            break;
        }
        EMPTY_KEY_BUFFER();
        ACTIVATE_BUTTONS(start_buttons);
    }
}

/* 0x17fb4: from the main menu. "Weiter" takes the selected player at once; the button to load asks first */
int change_player_screen(void)
{
    int code;

    selected = last_player();
    open_start(wissel_buttons);
    for (;;) {
        code = read_keys(wissel_keys, 14);
        if (code >= 4 && code <= 13 && code - 4 == selected) {
            wait_key_up(wissel_keys, code);
            code = 2;
        }
        if (move(code) == 0) {
            wait_key_up(wissel_keys, code);
            continue;
        }
        switch (code) {
        case 0:
            play(1);
            draw_button(wissel_buttons[0], 1);
            wait_key_up(wissel_keys, code);
            if (slots[check_slot(selected, "m_start.c", 0x282)].used) {
                close_menu();
                choose_player();
                new_player = 0;
                intro_seen();
                return 1;
            }
            if (create_player()) {
                close_menu();
                new_player = 1;
                intro_wanted();
                return 1;
            }
            /* PORT: the original leaves the button pressed */
            draw_button(wissel_buttons[0], 0);
            break;
        case 1:
            delete_row(wissel_buttons);
            wait_key_up(wissel_keys, code);
            break;
        case KEY_ENTER:
        case 2:
            play(1);
            draw_button(wissel_buttons[2], 1);
            wait_key_up(wissel_keys, code);
            if (!slots[check_slot(selected, "m_start.c", 0x2ae)].used) {
                if (create_player()) {
                    close_menu();
                    return 1;
                }
            } else {
                wait_speech();
                play(6);
                if (ask_yes_no("M\224chtest du %s laden?", slots[selected].name)) {
                    close_menu();
                    choose_player();
                    return 1;
                }
            }
            draw_button(wissel_buttons[2], 0);
            break;
        case 3:
            play(1);
            draw_button(wissel_buttons[3], 1);
            wait_key_up(wissel_keys, code);
            show_help(wissel_help, options.sound != 2);
            draw_button(wissel_buttons[3], 0);
            break;
        default:
            if (code < 4 || code > 13)
                continue;
            play(2);
            select_row(code - 4);
            wait_key_up(wissel_keys, code);
            break;
        }
        EMPTY_KEY_BUFFER();
        ACTIVATE_BUTTONS(wissel_buttons);
    }
}
