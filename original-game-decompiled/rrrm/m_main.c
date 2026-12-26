/* m_main.c: 0x163fa-0x171a0: the main menu. A map of a world that slides in from the side (0x167e2, 0x16957) is left
   out, as nothing calls it: see docs/hidden-content.md. */
#include "rrrm.h"

/* 0x163fa: "Welcome to ..." and, half of the time, one more line */
static void race_speech(void)
{
    int r;

    wait_speech();
    play(world_speech[slots[check_slot(current_slot, "m_main.c", 0)].world]);
    wait_speech_or_key();
    r = rand() % 10;
    if (r < 5)
        play(start_speech[r]);
    wait_speech_or_key();
}

/* 0x1646e */
static void fill_overdracht(void)
{
    slot_to_overdracht();
    overdracht.race_done = 0;
}

/* 0x1650f: the map of the world with its three or four parts; the parts already done are ticked */
void draw_world(int world, int stage)
{
    struct font old = get_font();
    struct module_place *place;
    int mouse = mouse_on;
    int i, name, n = 0;

    if (mouse)
        SET_MOUSE_OFF();
    buffer_draw_anim(23, world, 0x127, 0xd7);
    for (i = 0; i < 4; i++) {
        if (world_modules[world][i] == 0)
            continue;
        name = slots[current_slot].groep == 0 && i == 3 ? 2 : i;
        place = &module_places[world][n];
        if (i < stage) {
            set_font(coloured(FONT_18, 0x5b, 0xff, 0xc1, 0xb2));
            buffer_draw_anim(7, 0, place->x, place->y);
            buffer_draw_anim(7, 0, place->tick_x, place->tick_y);
        } else {
            set_font(coloured(FONT_18, 0xfc, 0xff, 0xfd, 0xfe));
            buffer_draw_anim(2, n, place->x, place->y);
        }
        print_wrapped_in(FONT_18, place->x + 0x1e, place->y + 2, place->x + 0x82, "%s", somnaam[name]);
        n++;
    }
    set_font(old);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x16aa6 */
static void draw_player(void)
{
    struct font old = get_font();
    struct slot *s = &slots[check_slot(current_slot, "m_main.c", 495)];
    int mouse = mouse_on;

    if (mouse)
        SET_MOUSE_OFF();
    set_font(coloured(FONT_18, 0xfc, 0, 0xfd, 0xfe));
    print_at(FONT_18, 0x160, 0x59, "%-14s", s->name);
    print_at(FONT_18, 0x160, 0x76, "%-2d", s->groep + 3);
    print_at(FONT_18, 0x16b, 0x93, "%-9s", control.device == 0 ? "Tastatur" : control.device == 1 ? "Joystick 1" : "Unbekannt");
    print_at(FONT_18, 0x203, 0x76, "%-9d", s->points[0]);
    set_font(old);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x16c3c */
static void open_main(void)
{
    struct slot *s = &slots[check_slot(current_slot, "m_main.c", 520)];
    int i, mouse = mouse_on;

#ifdef PORT                             /* the original writes these at "Ende" and before a race only: a new player was
                                           lost when the PC was switched off here, and now when the page is closed; so
                                           were the keys and options that were just chosen */
    if (s->used && s->control_file[0]) {
        save_options(s->opties_file);
        save_control(s->control_file);
    }
    save_slots();
    save_scores();
#endif
    error = use_anims(anims_main);
    if (error)
        fatal_exit("%s(%d) : main_cfg error detected : %s\n", "m_main.c", 512, error_text(error));
    if (mouse)
        SET_MOUSE_OFF();
    show_picture("HOOFD.PCX");
    init_mem_button(main_buttons);
    for (i = 0; i < 8; i++)
        draw_button(main_buttons[i], 0);
    draw_world(s->world, s->stage);
    draw_player();
    if (mouse)
        SET_MOUSE_ON();
    open_menu(main_buttons);
}

static void save_all(void)
{
    fill_overdracht();
    save_player(current_slot);
    write_overdracht();
}

/* 0x16d72 */
int main_menu(int welcome)
{
    int code, row;

    open_main();
    if (welcome)
        play(0x28);
    for (;;) {
        code = read_keys(main_keys, 8);
        if (code == KEY_ESC)
            code = 0;
        if (code == KEY_ENTER)
            code = 1;
        if (code < 0 || code > 7)
            continue;
        play(1);
        draw_button(main_buttons[code], 1);
        wait_key_up(main_keys, code);
        switch (code) {
        case 0:                         /* end */
            close_menu();
            save_all();
            return 0;
        case 1:                         /* start */
            race_speech();
            close_menu();
            save_all();
            save_slots();
            save_scores();
            free_fonts();
            DO_USER_EXIT(40);
            break;
        case 2:
            close_menu();
            control_screen();
            open_main();
            break;
        case 3:
            close_menu();
            options_screen();
            slots[check_slot(current_slot, "m_main.c", 0)].groep = options.groep;
            open_main();
            break;
        case 4:                         /* a new game */
            wait_speech();
            play(6);
            if (ask_yes_no("Bist du sicher, da\341 du neu anfangen m\224chtest?")) {
                struct slot *s = &slots[check_slot(current_slot, "m_main.c", 0)];

                row = add_score(s->name, s->points[0], s->world, s->groep);
                reset_player(current_slot);
                save_player(current_slot);
                if (row >= 0 && row < 10) {
                    close_menu();
                    new_score_screen(row);
                    open_main();
                    break;
                }
                draw_world(s->world, s->stage);
                draw_player();
            }
            draw_button(main_buttons[code], 0);
            break;
        case 5:
            close_menu();
            score_screen();
            open_main();
            break;
        case 6:                         /* another player */
            wait_speech();
            play(6);
            if (ask_yes_no("Bist du sicher, da\341 du dieses Spiel beenden m\224chtest?")) {
                close_menu();
                change_player_screen();
                open_main();
                break;
            }
            draw_button(main_buttons[code], 0);
            break;
        case 7:
            show_help(main_help, options.sound != 2);
            draw_button(main_buttons[code], 0);
            break;
        }
        EMPTY_KEY_BUFFER();
        ACTIVATE_BUTTONS(main_buttons);
    }
}
