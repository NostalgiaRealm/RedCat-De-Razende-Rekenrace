/* text.c: 0x118d6-0x12923: text in one of the six fonts. Two kinds: sets of characters that rcascii.c draws, all of
   one width, and .fnt files. The older window for a name (0x1212c) and two windows over rctools.c's messages (0x127aa,
   0x1287a) are left out: nothing calls them. */
#include "rrrm.h"

static int current_font;                /* 0x56084 */

/* 0x118d6 */
void load_fonts(void)
{
    struct ascii_set *set;
    struct font f;
    int i;

    for (i = 0; i < 6; i++) {
        if (fonts[i].type == 0)
            fonts[i].handle = fnt_load(fonts[i].name);
        else if (fonts[i].type == 1) {
            fonts[i].handle = 0;
            set = malloc(sizeof *set);
            if (set == NULL)
                fatal_exit("%s(%d): not enough memory to allocate for ascii %s \n", "text.c", 85, fonts[i].name);
            strncpy(set->name, fonts[i].name, 20);
            if (load_ascii_set(set))
                fatal_exit("%s(%d): failed initialise ascii %s \n", "text.c", 89, fonts[i].name);
            fonts[i].handle = (intptr_t)set;
        }
    }
    f = fonts[FONT_SANS];
    f.fg = 0xfc;
    shade_font(&f, 0);
    set_font(f);
}

/* 0x119c9 */
void free_fonts(void)
{
    int i;

    for (i = 0; i < 6; i++) {
        if (fonts[i].type == 0)
            fnt_free(fonts[i].handle);
        else if (fonts[i].type == 1 && fonts[i].handle)
            free((void *)fonts[i].handle);
        fonts[i].handle = 0;
    }
}

/* 0x11a15 */
static int check_font(int n)
{
    if (n < 0 || n > 5)
        fatal_exit("%s(%d): selcted font (%d) has not been initialized.", "text.c", 0x60, n);
    return n;
}

static int is_space(char c)
{
    return c == 0 || c == '\t' || c == '\n' || c == ' ';
}

/* 0x11a2d: the spaces at s and the word after them; returns how many characters */
static int next_word(char *s, char *word)
{
    int i, in_word = 0;

    for (i = 0;; i++) {
        if (is_space(s[i])) {
            if (in_word || s[i] == 0) {         /* the original runs on past the end of a text that ends in spaces */
                word[i] = 0;
                return i;
            }
        } else
            in_word = 1;
        word[i] = s[i];
    }
}

/* 0x11a7e: does the space before the word hold a new line? */
static int starts_line(char *s)
{
    for (;; s++) {
        if (*s == '\n')
            return 1;
        if (*s == 0 || !is_space(*s))
            return 0;
    }
}

/* 0x11aae */
static char *skip_space(char *s)
{
    while (*s && is_space(*s))
        s++;
    return s;
}

static int text_width(int font, char *s)
{
    if (fonts[font].type == 0)
        return fnt_width(fonts[font].handle, s);
    return strlen(s) * ((struct ascii_set *)fonts[font].handle)->xsize;
}

#define FORMAT(s, fmt) do { va_list args; va_start(args, fmt); _vsnprintf(s, 256, fmt, args); va_end(args); } while (0)

/* 0x11acd: text between x and xmax, in the buffer */
void print_wrapped_in(int font, int x, int y, int xmax, char *fmt, ...)
{
    char s[256], word[256];             /* the original has 64 for a word */
    char *p;
    int at, i, n, w;

    check_font(font);
    FORMAT(s, fmt);
    n = strlen(s);
    at = x;
    for (i = 0; i < n;) {
        i += next_word(s + i, word);
        p = word;
        w = text_width(font, p);
        if (at + w >= xmax || (fonts[font].type == 0 && starts_line(word))) {
            if (fonts[font].type == 0)
                y += fnt_height(fonts[font].handle, 'A') + 1;
            else
                y += ((struct ascii_set *)fonts[font].handle)->ysize + 2;
            p = skip_space(word);
            w = text_width(font, p);
            at = x;
        }
        if (fonts[font].type == 0)
            fnt_buffer_print(fonts[font].handle, at, y, p);
        else
            buffer_print(at, y, "%s", p);
        at += w;
    }
}

/* the end of a text that is wider than w becomes "..." */
static void fit(int font, char *s, int w)
{
    int n;

    for (n = strlen(s) - 1; n > 0 && s[n] == ' '; n--)
        s[n] = 0;
    while (text_width(font, s) >= w && (n = strlen(s)) > 4) {
        s[n - 1] = 0;
        s[n - 2] = s[n - 3] = s[n - 4] = '.';
    }
}

/* 0x11cf0: one line, in the buffer */
void print_in(int font, int x, int y, int w, char *fmt, ...)
{
    char s[256];

    check_font(font);
    FORMAT(s, fmt);
    fit(font, s, w);
    if (fonts[font].type == 0)
        fnt_buffer_print(fonts[font].handle, x, y, s);
    else
        buffer_print(x, y, "%s", s);
}

/* 0x11eb6: the same on the screen */
void screen_print_in(int font, int x, int y, int w, char *fmt, ...)
{
    char s[256];

    check_font(font);
    FORMAT(s, fmt);
    fit(font, s, w);
    if (fonts[font].type == 0)
        fnt_print(fonts[font].handle, x, y, s);
    else
        pixel_printf(x, y, "%s", s);
}

/* 0x1201c */
void print_at(int font, int x, int y, char *fmt, ...)
{
    char s[256];

    check_font(font);
    FORMAT(s, fmt);
    print_in(font, x, y, scr_x_size - x - 1, "%s", s);
}

/* 0x120a8 */
void screen_print_at(int font, int x, int y, char *fmt, ...)
{
    char s[256];

    check_font(font);
    FORMAT(s, fmt);
    screen_print_in(font, x, y, scr_x_size - x - 1, "%s", s);
}

/* 0x12345: the colour between a text and its background, for the pairs the program uses */
static int between(int fg, int bk)
{
    int dark = bk == 0 || bk == 0x17 || bk == 0x20 || bk == 0xa0;

    if (fg == 1 && bk == 0x0f)
        return 0xfd;
    if (fg == 1 && bk == 0xfa)
        return 0xfc;
    if (fg == 0x7e && dark)
        return 0x8c;
    if (fg == 0x80 && dark)
        return 0xb3;
    if (fg == 0xf6 && (bk == 0 || bk == 0xa0))
        return 4;
    if (fg == 0xf6 && (bk == 0x17 || bk == 0x20))
        return 0x52;
    if (fg == 0xfb && bk == 0)
        return 0xfc;
    if (fg == 0xfc && bk == 0)
        return 0xfd;
    return (fg + bk) / 2;
}

/* 0x12466 */
struct font get_font(void)
{
    return fonts[current_font];
}

/* 0x124c9: make a font the current one, in these colours */
void set_font(struct font f)
{
    int i, k;

    for (i = 0; i < 6; i++)
        if (fonts[i].type == f.type && fonts[i].handle == f.handle)
            break;
    if (i == 6)
        return;
    current_font = i;
    if (f.type == 0) {
        fnt_recolour(f.handle, fonts[i].fg, f.fg);
        fnt_recolour(f.handle, fonts[i].bk, f.bk);
        for (k = 0; f.shades[k] > 0; k++)
            fnt_recolour(f.handle, fonts[i].shades[k], f.shades[k]);
        f.shades[k] = -1;
    } else {
        SET_CURRENT_ASCII_SET((void *)f.handle);
        SET_ASCII_FG_COLOR(f.fg);
        SET_ASCII_BK_COLOR(f.bk);
        SET_ASCII_COLOR(f.shades[0], fonts[i].shades[0]);
    }
    fonts[i] = f;
}

/* 0x1276f */
void shade_font(struct font *f, int bk)
{
    if (bk == 10000) {
        f->fg = 0xfc;
        f->shades[0] = 0xfd;
        f->shades[1] = 0xfe;
        return;
    }
    if (f->bk != 0xff)
        bk = f->bk;
    f->shades[0] = between(f->fg, bk);
}

/* our short form of what every screen does before a set_font */
struct font coloured(int font, int fg, int bk, int shade1, int shade2)
{
    struct font f = fonts[font];

    f.fg = fg;
    f.bk = bk;
    f.shades[0] = shade1;
    f.shades[1] = shade2;
    return f;
}
