/* font.c: 0x15e4f-0x163fa: the .fnt files: 256 entries {width, height, offset} and the characters behind them, one byte
   for every pixel. A font changes colour by going through all of its pixels. */
#include "rrrm.h"

struct fnt_char { short w, h; int offset; };

static char  fnt_ready;                 /* 0x5662c */
static char *fnt_data[10];              /* 0x649a0 */

/* 0x15e6c */
static int check_fnt(char *file, int line, int n)
{
    if (!fnt_ready)
        fatal_exit("%s(%d) : font (%d) was not allocated.\n", file, line, n);
    if (n < 0 || n > 9)
        fatal_exit("%s(%d) : illegal font handle ( %d ) detected\n", file, line, n);
    return n;
}

static struct fnt_char *char_of(int n, unsigned char c)
{
    return (struct fnt_char *)fnt_data[n] + c;
}

/* 0x15ebc */
void fnt_free(int n)
{
    fnt_ready = 1;
    check_fnt("font.c", 99, n);
    if (fnt_data[n])
        free(fnt_data[n]);
    fnt_data[n] = NULL;
}

/* 0x15f08 */
int fnt_load(char *name)
{
    int size, i;

    if (!file_exists(name))
        fatal_exit("%s(%d) : file %s not found\n", "font.c", 115, name);
    size = file_size(name);
    if (size < 1)
        fatal_exit("%s(%d) : illegal file size %d not found\n", "font.c", 118, size);
    fnt_ready = 1;
    for (i = 0; i < 10 && fnt_data[i]; i++)
        ;
    if (i > 9)
        fatal_exit("%s(%d) : can not handle more than %d fonts.\n", "font.c", 129, 10);
    fnt_data[i] = malloc(size);
    if (fnt_data[i] == NULL)
        fatal_exit("%s(%d) : unable to allocate %d bytes for %s.\n", "font.c", 132, size, name);
    if (load_raw(fnt_data[i], size, name))
        fatal_exit("%s(%d) : error while reading %s.\n", "font.c", 135, name);
    return i;
}

/* 0x15fec */
void fnt_recolour(int n, unsigned char from, unsigned char to)
{
    struct fnt_char *f;
    char *p;
    int i, k;

    if (from == to)
        return;
    check_fnt("font.c", 152, n);
    for (i = 0; i < 256; i++) {
        f = char_of(n, i);
        if (f->h < 0 || f->w < 0 || f->offset < 0)
            continue;
        p = fnt_data[n] + f->offset;
        for (k = 0; k < f->w * f->h; k++)
            if ((unsigned char)p[k] == from)
                p[k] = to;
    }
}

/* 0x160a6, 0x1620c */
static void put_char(int n, int *x, int y, unsigned char c, int buffer)
{
    struct fnt_char *f;

    check_fnt("font.c", buffer ? 243 : 180, n);
    f = char_of(n, c);
    if (f->w <= 0 || f->h <= 0 || f->offset < 0)
        return;
    if (buffer)
        buffer_blt_char(xvga_screen, fnt_data[n] + f->offset, *x, y, f->w, f->h);
    else
        blt_char(xvga_screen, fnt_data[n] + f->offset, *x, y, f->w, f->h);
    *x += f->w;
}

/* 0x16106: down by the height of the first character that has one */
static void next_line(int n, int *y)
{
    int i;

    check_fnt("font.c", 202, n);
    for (i = 0; i < 256; i++)
        if (char_of(n, i)->h > 0) {
            *y += char_of(n, i)->h;
            return;
        }
}

static void put_text(int n, int x, int y, unsigned char *s, int buffer)
{
    int left = x;

    for (; *s; s++)
        if (*s == '\n') {
            next_line(n, &y);
            x = left;
        } else
            put_char(n, &x, y, *s, buffer);
}

/* 0x16148 */
void fnt_print(int n, int x, int y, char *s)
{
    check_fnt("font.c", 225, n);
    put_text(n, x, y, (unsigned char *)s, 0);
}

/* 0x1626c */
void fnt_buffer_print(int n, int x, int y, char *s)
{
    check_fnt("font.c", 270, n);
    put_text(n, x, y, (unsigned char *)s, 1);
}

/* 0x16328 */
int fnt_width(int n, char *s)
{
    int w = 0;

    check_fnt("font.c", 290, n);
    for (; *s; s++)
        w += char_of(n, *s)->w;
    return w;
}

/* 0x163cd */
int fnt_height(int n, unsigned char c)
{
    check_fnt("font.c", 318, n);
    return char_of(n, c)->h;
}
