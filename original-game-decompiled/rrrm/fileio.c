/* fileio.c: 0x1153b-0x118d6: the program's own files. Each starts with 16 bytes: a name of four letters, the size of
   what follows and a version. */
#include "rrrm.h"

struct file_head {
    char  tag[4];
    int   size;
    short version;
    char  unused[6];
};

/* 0x1153b */
int file_exists(char *name)
{
    FILE *f = fopen(name, "r");

    if (f == NULL)
        return 0;
    if (fclose(f))
        fatal_exit("%s(%d), unable to close file %s", "fileio.c", 42, name);
    return 1;
}

/* 0x11573: nothing calls it */
int file_size(char *name)
{
    FILE *f = fopen(name, "rb");
    int n = 0;

    if (f) {
        fseek(f, 0, SEEK_END);
        n = ftell(f);
        fclose(f);
    }
    return n;
}

/* 0x115a8 */
int load_raw(void *p, int size, char *name)
{
    FILE *f = fopen(name, "rb");
    int n;

    if (f == NULL)
        return 1000;
    n = fread(p, 1, size, f);
    if (fclose(f))
        fatal_exit("%s(%d), unable to close file %s", "fileio.c", 77, name);
    return n != size;
}

/* 0x11676 */
void init_files(void)
{
    char img[144], ind[144];

    file_path(img, "rrrrcs.img");
    if (init_fileio(file_path(ind, "rrrrcs.ind"), img))
        fatal_exit("%s(%d) : Unable to initialize resource file %s.\n", "fileio.c", 121, "rrrrcs.img");
    file_path(img, "rrrsnd.img");
    if (init_snd_fileio(file_path(ind, "rrrsnd.ind"), img))
        fatal_exit("%s(%d) : Unable to initialize sound resource file %s.\n", "fileio.c", 124, "rrrsnd.img");
}

/* 0x1170f */
static int read_head(struct file_head *h, char *name, char *tag, short version)
{
    int r = load_raw(h, sizeof *h, name);

    error = r;
    if (r == 0)
        r = strncmp(tag, h->tag, 4) != 0 || version != h->version;
    return r;
}

int check_file(char *name, char *tag, short version)
{
    struct file_head h;

    return error = read_head(&h, name, tag, version);
}

/* 0x1174a. PORT: size is the room there is; the original trusts the size in the file */
int load_data(void *p, char *name, char *tag, short version, int size)
{
    struct file_head h;
    FILE *f;
    int n;

    if (read_head(&h, name, tag, version))
        return 1;
#ifdef PORT
    if (h.size != size)
        return 1;
#endif
    f = fopen(name, "rb");
    if (f == NULL)
        return 1000;
    if (fseek(f, sizeof h, SEEK_SET)) {
        if (fclose(f))
            fatal_exit("%s(%d), unable to close file %s", "fileio.c", 155, name);
        return 1;
    }
    n = fread(p, 1, h.size, f);
    if (fclose(f))
        fatal_exit("%s(%d), unable to close file %s", "fileio.c", 161, name);
    return n != h.size;
}

/* 0x11806 */
int save_data(char *tag, short version, void *p, int size, char *name)
{
    struct file_head h;
    FILE *f;
    int n;

    memset(&h, 0, sizeof h);            /* the original leaves the last six bytes as they are */
    memcpy(h.tag, tag, 4);
    h.size = size;
    h.version = version;
    f = fopen(name, "wb");
    if (f == NULL)
        return 1000;
    n = fwrite(&h, 1, sizeof h, f);
    n += fwrite(p, 1, size, f);
    if (fclose(f))
        fatal_exit("%s(%d), unable to close file %s", "fileio.c", 182, name);
    return n == size + (int)sizeof h ? 0 : 1001;
}
