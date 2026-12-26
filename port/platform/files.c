/* Files and C library functions as the original expects them. Reading looks among the saves first and then in the
   game's files, whatever the drive, directory or case the game asks for; writing always makes a save.
   Made from the decompilation's port/orig/dosfile.c (MIT). Changes: the host has the files, a file is read piece by
   piece instead of whole, saves can be removed. */
#include <errno.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <time.h>

#include "dostypes.h"
#include "host.h"
#include "pc.h"

#define MAX_FILES 32

static struct dos_file files[MAX_FILES];
static int lengths[MAX_FILES];

const char *dos_errlist[256];

void pc_files_init(void)
{
    int i;

    for (i = 0; i < MAX_FILES; i++)
        files[i]._handle = -1;
    for (i = 0; i < 256; i++)
        dos_errlist[i] = "error";
}

/* the name without drive and directory */
static const char *base_name(const char *name)
{
    const char *p, *base = name;

    for (p = name; *p; p++)
        if (*p == '\\' || *p == '/' || *p == ':')
            base = p + 1;
    return base;
}

/* sb.ins holds the sound card the PC had; ours is always the one in BLASTER (dos_getenv) */
static int size_of(const char *name)
{
    name = base_name(name);
    return !*name || strcasecmp(name, "sb.ins") == 0 ? -1 : host_file_size(name);
}

struct dos_file *dos_fopen(const char *name, const char *mode)
{
    struct dos_file *f;
    int i, size = size_of(name);

    for (i = 0; i < MAX_FILES && files[i]._handle != -1; i++)
        ;
    if (i == MAX_FILES) {
        errno = EMFILE;
        return NULL;
    }
    if (mode[0] == 'r' && size < 0) {
        errno = ENOENT;
        host_event(base_name(name), -1);
        return NULL;
    }
    f = &files[i];
    memset(f, 0, sizeof *f);
    snprintf(f->path, sizeof f->path, "%s", base_name(name));
    if (mode[0] != 'r' || strchr(mode, '+')) {
        f->writing = 1;
        if (mode[0] != 'w' && size > 0) {
            f->data = malloc((size_t)size);
            f->size = f->room = host_file_read(f->path, 0, f->data, size);
        }
        f->pos = mode[0] == 'a' ? f->size : 0;
    } else
        f->size = size;
    f->_handle = i;
    lengths[i] = f->size;
    return f;
}

int dos_fclose(struct dos_file *f)
{
    if (!f || f->_handle == -1)
        return -1;
    if (f->writing)
        host_file_write(f->path, f->data, f->size);
    free(f->data);
    f->data = NULL;
    f->_handle = -1;
    return 0;
}

size_t dos_fread(void *p, size_t size, size_t n, struct dos_file *f)
{
    int want = (int)(size * n), left = f->size - f->pos;

    if (want > left)
        want = left;
    if (want > 0) {
        if (f->data)
            memcpy(p, f->data + f->pos, (size_t)want);
        else
            want = host_file_read(f->path, f->pos, p, want);
        f->pos += want;
    }
    return size && want > 0 ? (size_t)want / size : 0;
}

size_t dos_fwrite(const void *p, size_t size, size_t n, struct dos_file *f)
{
    size_t want = size * n;

    if (!f->writing) {
        f->err = 1;
        return 0;
    }
    if (f->pos + (int)want > f->room) {
        int room = (f->pos + (int)want) * 2 + 256;
        unsigned char *q = realloc(f->data, (size_t)room);

        if (!q) {
            f->err = 1;
            return 0;
        }
        f->data = q;
        f->room = room;
    }
    if (want)
        memcpy(f->data + f->pos, p, want);
    f->pos += (int)want;
    if (f->pos > f->size)
        f->size = f->pos;
    lengths[f->_handle] = f->size;
    return n;
}

int dos_fseek(struct dos_file *f, int off, int whence)
{
    int pos = off + (whence == SEEK_CUR ? f->pos : whence == SEEK_END ? f->size : 0);

    if (pos < 0 || pos > f->size)
        return -1;
    f->pos = pos;
    return 0;
}

int dos_ftell(struct dos_file *f) { return f->pos; }

int dos_fgetc(struct dos_file *f)
{
    unsigned char c;

    return dos_fread(&c, 1, 1, f) == 1 ? c : EOF;
}

int dos_fprintf(struct dos_file *f, const char *fmt, ...)
{
    char s[1024];
    va_list ap;
    int n;

    va_start(ap, fmt);
    n = vsnprintf(s, sizeof s, fmt, ap);
    va_end(ap);
    if (n >= (int)sizeof s)
        n = sizeof s - 1;
    if (n > 0)
        dos_fwrite(s, 1, (size_t)n, f);
    return n;
}

int dos_filelength(int handle)
{
    return handle >= 0 && handle < MAX_FILES ? lengths[handle] : -1;
}

/* what is left of an open file, by its handle */
int dos_read(int handle, void *p, int n)
{
    if (handle < 0 || handle >= MAX_FILES || files[handle]._handle == -1 || n < 0)
        return -1;
    return (int)dos_fread(p, 1, (size_t)n, &files[handle]);
}

int dos_access(const char *name, int mode) { return size_of(name) >= 0 ? 0 : -1; }
int dos_mkdir(const char *name) { return 0; }

int dos_remove(const char *name)
{
    if (size_of(name) < 0)
        return -1;
    host_file_remove(base_name(name));
    return 0;
}

/* ---- directory search: only "*.EXT" among the saves (the pupils' files) ---- */

static char wanted[8];

unsigned _dos_findnext(struct find_t *f)
{
    return host_file_find(wanted, f->next++, f->name, sizeof f->name) ? 0 : 18;     /* 18: no more files */
}

unsigned _dos_findfirst(const char *pattern, unsigned attrib, struct find_t *f)
{
    const char *ext = strrchr(pattern, '.');

    f->next = 0;
    if (!ext)
        return 2;
    snprintf(wanted, sizeof wanted, "%s", ext);
    return _dos_findnext(f);
}

/* ---- the C library ---- */

int stricmp(const char *a, const char *b) { return strcasecmp(a, b); }

char *itoa(int v, char *s, int base)
{
    sprintf(s, base == 16 ? "%x" : "%d", v);
    return s;
}

void _splitpath(const char *path, char *drive, char *dir, char *fname, char *ext)
{
    const char *base = base_name(path), *dot = strrchr(base, '.');

    drive[0] = 0;
    if (path[0] && path[1] == ':') {
        sprintf(drive, "%.2s", path);
        path += 2;
    }
    sprintf(dir, "%.*s", base > path ? (int)(base - path) : 0, path);
    if (!dot)
        dot = base + strlen(base);
    sprintf(fname, "%.*s", dot - base > 8 ? 8 : (int)(dot - base), base);
    sprintf(ext, "%.4s", dot);
}

void _makepath(char *path, const char *drive, const char *dir, const char *fname, const char *ext)
{
    size_t n = strlen(dir);

    sprintf(path, "%.1s%s%s%s%s%s%s", drive, *drive ? ":" : "", dir,
            n && dir[n - 1] != '\\' && dir[n - 1] != '/' ? "\\" : "", fname,
            *ext && *ext != '.' ? "." : "", ext);
}

struct tm *_localtime(const time_t *t, struct tm *tm)
{
    struct tm *p = localtime(t);

    if (p)
        *tm = *p;
    return tm;
}

/* The CD's drive (locate_cd_rom takes it from NOCD and then does not search) and the sound card */
char *dos_getenv(const char *name)
{
    static char drive[] = "D", card[] = "A220 I5 D1";

    if (strcmp(name, "NOCD") == 0)
        return drive;
    if (strcmp(name, "BLASTER") == 0)
        return card;
    return NULL;
}
