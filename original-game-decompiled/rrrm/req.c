/* req.c: 0x15276-0x15c5c: the three windows over a screen: req_rn.c asks a name, req_rq.c a yes or no, req_rw.c warns. */
#include "rrrm.h"

/* the form library (fm2.c) */
struct fm {
    char *title;
    struct fm_field *fields;
    struct button *buttons;
    void *wn;
    short cur, n;
};
extern struct fm *active_fm;
extern int field_editp;
extern int mouse_keys[256], keys[256];
struct fm *alloc_screen_fm(struct fm_field *fields, struct button *buttons);
int  calc_max_buttons(struct fm *fm);
int  init_fm_slots(void);
int  handle_field_edit(struct fm *fm, int n);
void __pascal SET_SCREEN_FM(struct fm *fm);
void __pascal UNSET_SCREEN_FM(struct fm *fm);
void __pascal SET_FM_COLORS(int prompt, int prompt_active, int prompt_text, int field, int field_active, int field_text, int form_text);

/* 0x29284: handle_screen_fm of fm2.c in a newer version: it starts typing at once instead of after Enter. Here without
   the moves between fields, as the one form has one field */
static short handle_name_fm(struct fm *fm)
{
    struct fm *save = active_fm;
    int nb = calc_max_buttons(fm);
    int i, n = 0, r = -1;

    active_fm = fm;
    SET_SCREEN_FM(fm);
    EMPTY_KEY_BUFFER();
    init_fm_slots();
    field_editp = 0;
    while (n == 0) {
        if (r < 0) {
            do
                r = handle_field_edit(fm, 0);
            while (r < 0);
            mouse_keys[0x41] = 0;
            mouse_keys[0x1c] = 0;
            keys[0x41] = 0;
            keys[0x1c] = 0;
        }
        if (r > 0) {
            n = r;
            break;
        }
        if (KEYISPRESSED(0x41) || KEYISPRESSED(0x25))
            n = 0x41;
        else if (KEYISPRESSED(1) || KEYISPRESSED(0x1e))
            n = 1;
        else if (KEYISPRESSED(0x1c)) {
            while (KEYISPRESSED(0x1c))
                ;
            r = -1;
            continue;
        }
        for (i = 0; i < nb && n == 0; i++)
            if (KEYISPRESSED(fm->buttons[i].key))
                n = fm->buttons[i].key;
        if (n == 0)
            r = handle_mouse();
    }
    UNSET_SCREEN_FM(fm);
    active_fm = save;
    init_fm_slots();
    return n;
}

/* over the grey screen: the window, its buttons and text; in the original each function has its own copy */
static void open_window(int anim, int x, int y, struct button *buttons)
{
    xvga_store_screen();
    grey_screen();
    buffer_draw_anim(anim, 0, x, y);
    for (; buttons->used; buttons++)
        buffer_draw_button(*buttons, 0);
}

static void close_window(int mouse, struct font old)
{
    if (mouse)
        SET_MOUSE_OFF();
    xvga_restore_screen();
    xvga_do_screen_update();
    xvga_store_screen();
    if (mouse)
        SET_MOUSE_ON();
    set_font(old);
}

/* what the original takes off both ends of a name.
   PORT: it takes every character above '}' for a space too, so a name could not begin or end with an umlaut */
static int not_in_name(unsigned char c)
{
#ifdef PORT
    return c < 0x21;
#else
    return c < 0x21 || c > 0x7d;
#endif
}

/* 0x15368: "Hallo, wie heisst du?" The name is changed if the answer is yes; size counts the 0 at its end */
int ask_name(char *name, int size)
{
    struct fm_field fields[2];          /* 0x152b8 */
    struct font old, f;
    struct fm *fm;
    char text[25];
    int mouse = mouse_on;
    int n, i, r;

    if (size > 24)
        size = 24;
    memset(text, 0, sizeof text);
    strncpy(text, name, size);
    memset(fields, 0, sizeof fields);
    fields[0].text = text;
    fields[0].anim = fields[0].step = -1;
    fields[0].w = size - 1;
    fields[0].h = 1;
    fields[0].x = 18;
    fields[0].y = 12;
    RESET_ANIM_BASE();                  /* so the pictures of the screen below stay in memory */
    error = use_anims(anims_naam);
    if (error)
        fatal_exit("%s(%d) : rnaam_cfg error detected : %s\n", "req_rn.c", 81, error_text(error));
    old = get_font();
    f = coloured(FONT_23, 0xfc, 0xff, 0x7d, 0x79);
    set_font(f);
    fm = alloc_screen_fm(fields, NULL);
    if (fm == NULL)
        fatal_exit(" %s(%d) : form init failed\n", "req_rn.c", 90);
    wait_speech();
    play(70);
    if (mouse)
        SET_MOUSE_OFF();
    open_window(36, 132, 138, naam_buttons);
    print_wrapped_in(FONT_23, 182, 188, 378, "Hallo, wie hei\341t du?");
    xvga_do_screen_update();
    f = fonts[FONT_SANS];
    f.fg = 0xfc;
    f.bk = 0;
    f.shades[0] = 0xfe;
    set_font(f);
    SET_FM_COLORS(0xff, 0xa9, 0xf9, 0, 0xa9, 0xfc, 0xfc);
    init_mem_button(naam_buttons);      /* PORT: the original does not, so the mouse cannot press them */
    fm->buttons = naam_buttons;
    ACTIVATE_BUTTONS(naam_buttons);
    if (mouse)
        SET_MOUSE_ON();
    EMPTY_KEY_BUFFER();
    r = handle_name_fm(fm);
    if (r == 0x1c)
        r = 24;
    if (r == 1)
        r = 30;
    if (r == 24 || r == 30)
        play(2);
    draw_button(naam_buttons[r == 24 ? 0 : 1], 1);
    close_window(mouse, old);
    while (KEYISPRESSED(0x1c) || KEYISPRESSED(24) || KEYISPRESSED(1) || KEYISPRESSED(30))
        ;
    if (r == 24) {
        for (n = strlen(text); n > 0 && not_in_name(text[n - 1]); n--)
            text[n - 1] = 0;
        for (i = 0; i < n && not_in_name(text[i]); i++)
            ;
        strncpy(name, text + i, size);
    }
    stop_speech();
#ifdef PORT
    free(fm);
#endif
    return r == 24;
}

/* 0x1574a: J or Enter: 1, N or Esc: 0 */
int ask_yes_no(char *fmt, ...)
{
    static short yes_no_keys[2] = { 36, 49 };       /* 0x15336 */
    struct font old;
    char s[256];
    va_list args;
    int mouse = mouse_on;
    int code, answer = -1;

    va_start(args, fmt);
    _vsnprintf(s, 256, fmt, args);
    va_end(args);
    old = get_font();
    set_font(coloured(FONT_23, 0xfc, 0xff, 0x7d, 0x79));
    RESET_ANIM_BASE();
    error = use_anims(anims_vraag);
    if (error)
        fatal_exit("%s(%d) : req_hvraag_cfg error detected : %s\n", "req_rq.c", 79, error_text(error));
    init_mem_button(vraag_buttons);
    if (mouse)
        SET_MOUSE_OFF();
    open_window(35, 157, 125, vraag_buttons);
    print_wrapped_in(FONT_23, 187, 155, 365, "%s", s);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
    poll();
    EMPTY_KEY_BUFFER();
    ACTIVATE_BUTTONS(vraag_buttons);
    while (answer < 0) {
        code = read_keys(yes_no_keys, 2);
        if (code == 0 || code == KEY_ENTER)
            answer = 1;
        else if (code == 1 || code == KEY_ESC)
            answer = 0;
        else
            continue;
        play(2);
        draw_button(vraag_buttons[!answer], 1);
        wait_key_up(yes_no_keys, code);
    }
    close_window(mouse, old);
    return answer;
}

/* 0x15a09 */
void warning(char *fmt, ...)
{
    static short ok_keys[1] = { 24 };   /* 0x15366 */
    struct font old;
    char s[256];
    va_list args;
    int mouse = mouse_on;
    int code;

    va_start(args, fmt);
    _vsnprintf(s, 256, fmt, args);
    va_end(args);
    old = get_font();
    set_font(coloured(FONT_23, 0xfc, 0xff, 0x7d, 0x79));
    RESET_ANIM_BASE();
    error = use_anims(anims_melding);
    if (error)
        fatal_exit("%s(%d) : req_vraag_cfg error detected : %s\n", "req_rw.c", 70, error_text(error));
    init_mem_button(melding_buttons);
    wait_speech();
    play(7);
    if (mouse)
        SET_MOUSE_OFF();
    open_window(34, 157, 125, melding_buttons);
    print_wrapped_in(FONT_23, 187, 155, 453, "%s", s);
    xvga_do_screen_update();
    if (mouse)
        SET_MOUSE_ON();
    poll();
    EMPTY_KEY_BUFFER();
    ACTIVATE_BUTTONS(melding_buttons);
    do
        code = read_keys(ok_keys, 1);
    while (code != 0 && code != KEY_ENTER && code != KEY_ESC);
    play(2);
    draw_button(melding_buttons[0], 1);
    wait_key_up(ok_keys, code);
    close_window(mouse, old);
}
