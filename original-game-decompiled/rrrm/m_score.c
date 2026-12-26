/* m_score.c: 0x18562-0x18d7d: the ten best games, over one of six pictures. */
#include "rrrm.h"

/* 0x18562 for one row, 0x1887b for all ten */
static void draw_score(int n, int is_new)
{
    struct area *a = &score_places[n];
    struct score *s = &scores[n];
    int mouse = mouse_on;

    if (is_new)
        set_font(coloured(FONT_23, 0xfc, 0xff, 0xfd, 0xfe));
    else
        set_font(coloured(FONT_23, 0x55, 0xff, 0x29, 0xe5));
    if (mouse)
        SET_MOUSE_OFF();
    print_in(FONT_23, a->x + 0x28, a->y, 0x32, "%-2d", n + 1);
    print_in(FONT_23, a->x + 100, a->y, 0x8c, "%-16s", s->name);
    print_in(FONT_23, a->x + 0xfa, a->y, 0xce, "%16s", racenames[s->world < 6 ? s->world : 5]);
    print_in(FONT_23, a->x + 0x1d2, a->y, 0x3b, "%2d", s->groep + 3);
    print_in(FONT_23, a->x + 0x217, a->y, scr_x_size - 0x221, "%6d", s->points);
    if (mouse)
        SET_MOUSE_ON();
}

/* 0x18b34; 0x18bf8 with the new score in another colour */
static void open_scores(int with_new)
{
    struct font old;
    int i, row, mouse = mouse_on;

    error = use_anims(anims_score);
    if (error)
        fatal_exit("%s(%d) : hiscore_cfg error detected : %s\n", "m_score.c", 227, error_text(error));
    show_picture(score_pictures[rand() % 6]);
    draw_anim(41, 0, 0, 0);
    draw_anim(42, 0, 0, 0x4c);
    init_mem_button(score_buttons);
    draw_button(score_buttons[0], 0);
    old = get_font();
    if (mouse)                          /* 0x1887b */
        SET_MOUSE_OFF();
    for (i = 0; i < 10; i++)
        draw_score(i, 0);
    if (mouse)
        SET_MOUSE_ON();
    if (with_new && (row = new_score_row()) >= 0)
        draw_score(row, 1);
    set_font(old);
    xvga_do_screen_update();
    open_menu(score_buttons);
}

static int wait_button(void)
{
    int code;

    do
        code = read_keys(score_keys, 1);
    while (code < -2 || code > 0);
    play(1);
    draw_button(score_buttons[0], 1);
    wait_key_up(score_keys, code);
    close_menu();
    return 1;
}

/* 0x18cad */
int score_screen(void)
{
    open_scores(0);
    return wait_button();
}

/* 0x18d1a */
int new_score_screen(int row)
{
    open_scores(1);
    return wait_button();
}
