/* A host without a window or sound for tests in a terminal. Time only passes while the game waits, so a run gives the
   same pictures every time.
     HOST_DATA  the game's files     HOST_SAVE  the saves     HOST_SCRIPT  commands, separated by spaces:
       wait:MS  key:SCANCODE  type:TEXT  down:SCANCODE  up:SCANCODE  click:X:Y  move:X:Y  shot:FILE.ppm  quit
       sound:N:DISTANCE  (the race: one of its sounds, that far away)
     HOST_AUDIO a file for what the card plays: unsigned 8 bits, at the rate and channels of its first line
     HOST_VIEW  the height of the race's view   HOST_FRAME  ms between two pictures (default 1000/60) */
#include <dirent.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <unistd.h>

#include "host.h"

void pc_key(int scan, int down);
void pc_char(int c);
void pc_mouse(int x, int y);
void pc_button(int n, int down);

static int audio_bytes;
static double clock_ms, script_due, release_at;
static int held;
static const char *script;
static const unsigned *shown, *shown_view;
static int shown_w, shown_h, view_w, view_h;

static const char *env(const char *name, const char *otherwise)
{
    const char *s = getenv(name);

    return s ? s : otherwise;
}

static int find_in(const char *dir, const char *name, char *path, size_t room)
{
    struct dirent *e;
    DIR *d;
    int found = 0;

    if (!*dir || !(d = opendir(dir)))
        return 0;
    while (!found && (e = readdir(d)))
        if (strcasecmp(e->d_name, name) == 0) {
            snprintf(path, room, "%s/%s", dir, e->d_name);
            found = 1;
        }
    closedir(d);
    return found;
}

static FILE *open_file(const char *name)
{
    char path[2048];

    if (find_in(env("HOST_SAVE", ""), name, path, sizeof path) || find_in(env("HOST_DATA", "."), name, path, sizeof path))
        return fopen(path, "rb");
    return NULL;
}

int host_file_size(const char *name)
{
    FILE *f = open_file(name);
    int n = -1;

    if (f) {
        fseek(f, 0, SEEK_END);
        n = (int)ftell(f);
        fclose(f);
    }
    return n;
}

int host_file_read(const char *name, int at, void *to, int n)
{
    FILE *f = open_file(name);

    if (!f)
        return 0;
    fseek(f, at, SEEK_SET);
    n = (int)fread(to, 1, (size_t)n, f);
    fclose(f);
    return n;
}

void host_file_write(const char *name, const void *data, int n)
{
    char path[2048];
    FILE *f;

    if (!*env("HOST_SAVE", ""))
        return;
    if (!find_in(env("HOST_SAVE", ""), name, path, sizeof path))
        snprintf(path, sizeof path, "%s/%s", env("HOST_SAVE", ""), name);
    if ((f = fopen(path, "wb"))) {
        if (n)
            fwrite(data, 1, (size_t)n, f);
        fclose(f);
    }
}

void host_file_remove(const char *name)
{
    char path[2048];

    if (find_in(env("HOST_SAVE", ""), name, path, sizeof path))
        unlink(path);
}

int play_fx(int sample, int dist) __attribute__((weak));

static int by_name(const void *a, const void *b) { return strcmp(a, b); }

int host_file_find(const char *extension, int nth, char *name, int room)
{
    static char found[256][13];
    int n = 0;
    struct dirent *e;
    DIR *d = opendir(env("HOST_SAVE", ""));

    while (d && n < 256 && (e = readdir(d))) {
        const char *p = strrchr(e->d_name, '.');

        if (p && strcasecmp(p, extension) == 0 && strlen(e->d_name) < sizeof found[0])
            strcpy(found[n++], e->d_name);
    }
    if (d)
        closedir(d);
    qsort(found, (size_t)n, sizeof found[0], by_name);
    if (nth >= n)
        return 0;
    snprintf(name, (size_t)room, "%s", found[nth]);
    return 1;
}

static void write_ppm(const char *name, const unsigned *p, int w, int h)
{
    FILE *f = fopen(name, "wb");
    int i;

    if (!f || !p) {
        perror(name);
        exit(2);
    }
    fprintf(f, "P6\n%d %d\n255\n", w, h);
    for (i = 0; i < w * h; i++) {
        fputc((int)(p[i] & 255), f);
        fputc((int)(p[i] >> 8 & 255), f);
        fputc((int)(p[i] >> 16 & 255), f);
    }
    fclose(f);
}

static void run_script(void)
{
    char s[512];
    int a, b, n;

    if (!script)
        script = env("HOST_SCRIPT", "");
    if (held && clock_ms >= release_at) {
        pc_key(held, 0);
        held = 0;
    }
    while (!held && clock_ms >= script_due) {
        while (*script == ' ')
            script++;
        if (!*script)
            return;
        n = 0;
        if (sscanf(script, "wait:%d%n", &a, &n) == 1 && n)
            script_due += a;
        else if (sscanf(script, "key:%i%n", &a, &n) == 1 && n) {
            pc_key(held = a, 1);
            release_at = clock_ms + 80;
        } else if (sscanf(script, "type:%500s%n", s, &n) == 1 && n)
            for (a = 0; s[a]; a++)
                pc_char(s[a]);
        else if (sscanf(script, "down:%i%n", &a, &n) == 1 && n)
            pc_key(a, 1);
        else if (sscanf(script, "up:%i%n", &a, &n) == 1 && n)
            pc_key(a, 0);
        else if (sscanf(script, "click:%d:%d%n", &a, &b, &n) == 2 && n) {
            pc_mouse(a, b);
            pc_button(1, 1);
            pc_button(1, 0);
        } else if (sscanf(script, "move:%d:%d%n", &a, &b, &n) == 2 && n)
            pc_mouse(a, b);
        else if (sscanf(script, "shot:%511s%n", s, &n) == 1 && n)
            write_ppm(s, shown, shown_w, shown_h);
        else if (sscanf(script, "view:%511s%n", s, &n) == 1 && n)
            write_ppm(s, shown_view, view_w, view_h);
        else if (sscanf(script, "sound:%d:%d%n", &a, &b, &n) == 2 && n && play_fx)
            play_fx(a, b);
        else if (strncmp(script, "quit", 4) == 0)
            exit(0);
        else {
            fprintf(stderr, "script: %s?\n", script);
            exit(2);
        }
        script += n;
    }
}

double host_now(void) { return clock_ms; }

void host_sleep(double ms)
{
    clock_ms += ms;
    run_script();
}

void host_frame(void) { host_sleep(atof(env("HOST_FRAME", "16.666666"))); }
int host_paused(void) { return 0; }

void host_present(const unsigned *screen, int w, int h, const unsigned *view, int vw, int vh)
{
    shown = screen;
    shown_w = w;
    shown_h = h;
    shown_view = view;
    view_w = vw;
    view_h = vh;
}

int host_view_height(void) { return atoi(env("HOST_VIEW", "400")); }
/* With HOST_AUDIO the card has a buffer that empties with the clock, as in a browser. */
static FILE *sound;
static double played_until;

int host_audio_queued(void)
{
    static int asked, wanted;

    if (!asked) {
        asked = 1;
        wanted = getenv("HOST_AUDIO") != NULL;
    }
    if (!wanted)
        return -1;
    return played_until > clock_ms ? (int)(played_until - clock_ms) * audio_bytes / 1000 : 0;
}

void host_audio_play(const void *samples, int n, int rate, int channels)
{
    if (!sound) {
        sound = fopen(getenv("HOST_AUDIO"), "wb");
        audio_bytes = rate * channels;
        fprintf(sound, "%d %d %.0f\n", rate, channels, clock_ms);
    }
    if (played_until < clock_ms) {                  /* silence until now, so that the place in the file is the time */
        int gap = played_until ? (int)((clock_ms - played_until) * rate / 1000) * channels : 0;

        while (gap-- > 0)
            fputc(0x80, sound);
        played_until = clock_ms;
    }
    fwrite(samples, 1, (size_t)n, sound);
    fflush(sound);
    played_until += n * 1000.0 / audio_bytes;
}

void host_audio_stop(void) { }

void host_event(const char *what, int value)
{
    if (value < 0)
        fprintf(stderr, "MISS %s\n", what);
    else
        printf("%s %d at %.0f ms\n", what, value, clock_ms);
}
