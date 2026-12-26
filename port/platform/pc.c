/* The PC the original programs run on: the clock, the keyboard and Sound Blaster at the level of their ports and
   interrupts, and the few Fastgraph and DOS extender functions the game's libraries call. The original keyboard
   handler (src/lib/int9v2.c) and sound mixer (src/lib/dma6.c) run on it unchanged.
   Made from the decompilation's port/orig/dospc.c (MIT). Changes: no SDL but a host (host.h), waiting that suits a
   browser, pictures of the race between its steps, a pause that stops the clock, and joystick values from the page. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "host.h"
#include "pc.h"

#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#define EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define EXPORT
#endif

#define W 640
#define H 480
#define TAP_MS      60          /* the shortest a key is down */
#define SCREEN_MS   10          /* what copying a whole screen to the video card takes; see the original dospc.c */
#define KBHIT_CALLS 4           /* how often the name's field looks for a key each ms */
#define LEAST_SLEEP 4           /* a browser's timer has no shorter one; the rest is kept for the next time */

typedef void (*vect)();

static struct pc_options opt;
static unsigned char screen[W * H];     /* the video card's memory */
static int video_mode = 25, screen_w = W, screen_h = H;
static unsigned dac[256];               /* RGBA in memory order */
static int dirty;
static double paused_ms;                /* the time spent in pauses is no time for the game */

struct pc_view (*pc_draw_view)(double alpha, int height);
void (*pc_race_step)(void);

static void poll(void);
static void present(void);
static void bios_int9(void);
static vect vectors[256] = { [9] = bios_int9 };

/* ---- time ------------------------------------------------------------------------------------ */

static double now(void)
{
    return host_now() - paused_ms;
}

static void pause_here(void)
{
    double since;

    if (!host_paused())
        return;
    since = host_now();
    present();
    while (host_paused())
        host_sleep(50);
    paused_ms += host_now() - since;
}

/* The game asks for very short waits in its loops. They are added up, and what a timer took too long is taken off. */
static void idle(double ms)
{
    static double owed;
    double began;

    owed += ms;
    if (owed >= LEAST_SLEEP) {
        poll();
        began = host_now();
        host_sleep(owed);
        owed -= host_now() - began;
        if (owed < -30)
            owed = -30;
        pause_here();
    }
    poll();
}

/* What the player can do now, for the page: when each was seen last */
static double typed_at = -1e9, film_at = -1e9, skip_at = -1e9, asked_at[3] = { -1e9, -1e9, -1e9 };

/* The page's skip becomes the original's Esc only where the program listens for it at that moment. A tap just after the end
   of the speech would otherwise be the Esc that stops the race. */
static double skip_wanted = -1e9;
EXPORT void pc_key(int scan, int down);
EXPORT void pc_skip(void) { skip_wanted = now(); }

static void take_skip(void)
{
    if (now() - skip_wanted > 250)
        return;
    skip_wanted = -1e9;
    pc_key(1, 1);
    pc_key(1, 0);
}

/* only smack.c calls these two */
unsigned dospc_ms(void)
{
    film_at = now();
    take_skip();
    return (unsigned)film_at;
}

void dospc_wait(int ms)
{
    film_at = now();
    take_skip();
    idle(ms);
}

void pc_may_skip(void)
{
    skip_at = now();
    take_skip();
}
void pc_asks(int what) { asked_at[what] = now(); }

/* Films that follow their sound never look at the clock, so each new picture counts too. */
void film_next_frame(void *film);           /* smack.c's own, renamed in CMakeLists.txt */
void SMACKNEXTFRAME(void *film)
{
    film_at = now();
    take_skip();
    film_next_frame(film);
}
void dospc_poll(void) { poll(); }

/* Watcom's clock(): hundredths of a second from DOS, whose time moves with the BIOS tick, 18.2 a second */
int dos_clock(void)
{
    idle(1);
    return (int)((double)(int)(now() / 54.9254) * 5.49254);
}

/* ---- the keyboard: scan codes at port 0x60, interrupt 9 -------------------------------------- */

static int scan_code;
#define KEYS_MAX 512
static unsigned char key_queue[KEYS_MAX];
static int keys_queued;

EXPORT void pc_key(int scan, int down)
{
    if (scan > 0 && scan < 0x80 && keys_queued < KEYS_MAX)
        key_queue[keys_queued++] = (unsigned char)(down ? scan : scan | 0x80);
}

/* A key that goes down and up at once would not be seen by a game that is busy with an animation: its release waits
   until it has been down for TAP_MS and the game has looked at it, or SEEN_MS have gone by (nobody listens to that key).
   Not while a name is typed: that goes through pc_char, and Enter must not wait for all those keys. */
#define SEEN_MS 600
static char key_seen[128];
void pc_key_seen(int key) { if (key < 128) key_seen[key] = 1; }

static void send_keys(void)
{
    static double since[128];
    static char is_down[128];
    int i, left;

    for (i = 0; i < keys_queued; i++) {
        int code = key_queue[i];

        if (code & 0x80) {
            int key = code & 0x7f;
            double down = now() - since[key];

            if (is_down[key] && (down < TAP_MS || (!key_seen[key] && down < SEEN_MS && now() - typed_at > 300)))
                break;
            is_down[key] = 0;
        } else if (!is_down[code]) {
            is_down[code] = 1;
            key_seen[code] = 0;
            since[code] = now();
        }
        scan_code = code;
        if (vectors[9])
            vectors[9]();
    }
    left = keys_queued - i;
    memmove(key_queue, key_queue + i, (size_t)left);
    keys_queued = left;
}

/* The BIOS's own interrupt 9: keys of a US keyboard into a buffer, for the program that lets its handler call this one
   (int9v2.c's USE_KEYBUFFER). The page types characters with pc_char, so any keyboard layout does. */
static int bios_key[16], bios_keys;

EXPORT void pc_char(int c)
{
    if (bios_keys < 16)
        bios_key[bios_keys++] = c & 0xff;
}

static void bios_int9(void)
{
    int code = scan_code;

    /* only what is not a character: the arrows, Enter, Backspace, Esc, Tab, Home, End, Delete */
    if (code & 0x80 || bios_keys == 16)
        return;
    switch (code) {
    case 1: bios_key[bios_keys++] = 1 << 8 | 27; break;
    case 14: bios_key[bios_keys++] = 14 << 8 | 8; break;
    case 15: bios_key[bios_keys++] = 15 << 8 | 9; break;
    case 28: bios_key[bios_keys++] = 28 << 8 | 13; break;
    default:
        if (code >= 59 && code <= 83)
            bios_key[bios_keys++] = code << 8;
    }
}

int dos_kbhit(void)
{
    static int calls;

    typed_at = now();
    if (++calls % KBHIT_CALLS == 0)
        idle(1);
    return bios_keys > 0;
}

int _bios_keybrd(int service)
{
    int k;

    while (!bios_keys)
        idle(1);
    k = bios_key[0];
    memmove(bios_key, bios_key + 1, (size_t)--bios_keys * sizeof bios_key[0]);
    return k;
}

/* ---- the Sound Blaster ----------------------------------------------------------------------- */

/* dma6.c's: the buffer the card plays over and over, in two halves. After each half the card interrupts, and the
   handler mixes that half anew. */
extern int dma_buffer_size;
static unsigned char *dma_block;        /* what realalloc() gave: dma6.c's only block */
static int dsp_command, dsp_args, dsp_arg[3];
static unsigned char dsp_out[4];
static int dsp_nout;
static int card_rate = 22050, card_stereo, card_vector, card_half;
static int card_plays;
static double card_due;                 /* without a sound device: when the next half would be over */

static void dsp_answer(int v)
{
    if (dsp_nout < 4)
        dsp_out[dsp_nout++] = (unsigned char)v;
}

static void card_start(int stereo)
{
    card_stereo = stereo;
    card_half = 0;
    card_plays = 1;
    card_due = now();
}

static void dsp_write(int v)
{
    static const struct { unsigned char command, args; } takes[] = {
        { 0x14, 2 }, { 0x40, 1 }, { 0x41, 2 }, { 0x48, 2 }, { 0xc6, 3 },
    };
    size_t i;

    if (dsp_args == 0) {
        dsp_command = v;
        for (i = 0; i < sizeof takes / sizeof takes[0]; i++)
            if (takes[i].command == v) {
                dsp_args = -takes[i].args;
                return;
            }
        switch (v) {
        case 0x1c: card_start(0); break;
        case 0xd0: card_plays = 0; host_audio_stop(); break;
        case 0xe1: dsp_answer(4); dsp_answer(5); break;     /* an SB 16 */
        }
        return;
    }
    dsp_arg[-dsp_args - 1] = v;         /* the last one lands in [0] */
    if (++dsp_args)
        return;
    switch (dsp_command) {
    case 0x40: card_rate = 1000000 / (256 - dsp_arg[0]); break;
    case 0x41: card_rate = dsp_arg[1] << 8 | dsp_arg[0]; break;
    case 0xc6: card_start(dsp_arg[2] >> 5 & 1); break;
    }
}

static void card_half_done(int heard)
{
    int half = dma_buffer_size / 2;

    if (vectors[card_vector])
        vectors[card_vector]();
    if (heard)
        host_audio_play(dma_block + card_half * half, half, card_rate, card_stereo ? 2 : 1);
    card_half = !card_half;
}

static void run_card(void)
{
    static int busy;
    int half = dma_buffer_size / 2, channels = card_stereo ? 2 : 1, queued, most;
    double half_ms;

    if (!card_plays || !dma_block || half <= 0 || busy)
        return;
    busy = 1;
    half_ms = half * 1000.0 / (card_rate * channels);
    queued = host_audio_queued();
    if (queued >= 0) {
        most = card_rate * channels * 90 / 1000;            /* enough for a slow picture */
        if (most < half * 2)
            most = half * 2;
        for (; queued < most; queued += half)
            card_half_done(1);
        card_due = now() + half_ms;
    } else {                    /* no sound device: at the card's pace all the same, or the game waits for ever */
        if (now() - card_due > 1000)
            card_due = now() - 1000;
        for (; card_due <= now(); card_due += half_ms)
            card_half_done(0);
    }
    busy = 0;
}

void *realalloc(int size)
{
    free(dma_block);
    return dma_block = malloc((size_t)size);
}

void realfree(void *p)
{
    if (p == dma_block)
        dma_block = NULL;
    free(p);
}

/* any real-mode address will do, as long as the buffer stays within 64K */
unsigned RealPtr(void *p) { return 0x20000000; }

/* ---- ports and interrupts -------------------------------------------------------------------- */

#define IS_CARD(port) ((port) >= 0x210 && (port) < 0x290)

unsigned inp(int port)
{
    unsigned v = 0;

    if (port == 0x60)
        return (unsigned)scan_code;
    if (IS_CARD(port))
        switch (port & 15) {
        case 5: return 1;               /* mixer: the interrupt is the card's */
        case 10:
            if (dsp_nout) {
                v = dsp_out[0];
                memmove(dsp_out, dsp_out + 1, sizeof dsp_out - 1);
                dsp_nout--;
            }
            return v;
        case 12: return 0;              /* ready for a command */
        case 14: return dsp_nout ? 0x80 : 0;
        }
    return 0;
}

unsigned outp(int port, int value)
{
    value &= 0xff;
    if (IS_CARD(port))
        switch (port & 15) {
        case 6:
            if (value == 0) {           /* a reset */
                dsp_nout = dsp_args = 0;
                dsp_answer(0xaa);
            }
            break;
        case 12: dsp_write(value); break;
        }
    return (unsigned)value;
}

vect _dos_getvect(int n) { return vectors[n & 255]; }

void _dos_setvect(int n, vect v)
{
    vectors[n & 255] = v;
    if (n != 9)
        card_vector = n & 255;
}

/* ---- the mouse (Fastgraph) ------------------------------------------------------------------- */

static int mouse_x = W / 2, mouse_y = H / 2;
static int mouse_min_x, mouse_max_x = W - 1, mouse_min_y, mouse_max_y = H - 1;
static struct { int down, count, x, y; } button[3];

EXPORT void pc_mouse(int x, int y)
{
    mouse_x = x < mouse_min_x ? mouse_min_x : x > mouse_max_x ? mouse_max_x : x;
    mouse_y = y < mouse_min_y ? mouse_min_y : y > mouse_max_y ? mouse_max_y : y;
}

/* 1 left, 2 right */
EXPORT void pc_button(int n, int down)
{
    if (n < 1 || n > 2)
        return;
    if (down) {
        button[n].count++;
        button[n].x = mouse_x;
        button[n].y = mouse_y;
    }
    button[n].down = down;
}

EXPORT int pc_mouse_x(void) { return mouse_x; }
EXPORT int pc_mouse_y(void) { return mouse_y; }

int fg_mouseini(void) { return 2; }
void fg_mousefin(void) { }

void fg_mouselim(int minx, int maxx, int miny, int maxy)
{
    mouse_min_x = minx;
    mouse_max_x = maxx;
    mouse_min_y = miny;
    mouse_max_y = maxy;
    pc_mouse(mouse_x, mouse_y);
}

void fg_mousemov(int x, int y) { pc_mouse(x, y); }

int fg_mousepos(int *x, int *y, int *buttons)
{
    poll();
    *x = mouse_x;
    *y = mouse_y;
    *buttons = button[1].down | button[2].down << 1;
    return 0;
}

/* the presses since the last call, and where the last one was */
int fg_mousebut(int n, int *count, int *x, int *y)
{
    *count = button[n].count;
    *x = button[n].x;
    *y = button[n].y;
    button[n].count = 0;
    return button[n].down;
}

/* ---- the screen (Fastgraph) ------------------------------------------------------------------ */

static unsigned char *vb_bits;          /* the one virtual buffer the libraries open */
static int vb_w, vb_h;

int fg_initpm(void) { return 0; }
int fg_svgainit(int method) { return 1; }
int fg_vbinit(void) { return 0; }

/* 0x13: 320x200, the intro's; every other mode the games set is 640x480 */
static void end_view(void);
int fg_setmode(int mode)
{
    end_view();                         /* the film of the winner comes straight after some races */
    video_mode = mode;
    screen_w = mode == 0x13 ? 320 : W;
    screen_h = mode == 0x13 ? 200 : H;
    memset(screen, 0, sizeof screen);
    dirty = 1;
    return 0;
}

void fg_erase(void)
{
    memset(screen, 0, sizeof screen);
    dirty = 1;
}

int fg_vbdefine(unsigned char *bits, int w, int h)
{
    vb_bits = bits;
    vb_w = w;
    vb_h = h;
    return 1;
}

int fg_vbopen(int handle) { return 0; }
int fg_vbclose(void) { return 0; }

/* ---- the race: steps at a fixed pace, pictures as many as the display takes ------------------- */

static struct pc_view view;             /* the last picture of the track; pixels NULL: the screen has it */
static int view_dirty;
static double view_alpha;
static struct { int x, y, w, h; } lights;       /* what the game put on the screen over the track; w 0: nothing */

#define VIEW_X 20                       /* where new2io.c has the track on the screen */
#define VIEW_H 401

static void end_view(void) { view.pixels = NULL; }

static void draw_lights(void)
{
    int row, y;

    for (row = 0; row < lights.h; row++) {
        y = lights.y + row + view.shift;
        if (y >= 0 && y < view.h)
            memcpy(view.pixels + y * view.w + lights.x - VIEW_X, screen + (lights.y + row) * W + lights.x, (size_t)lights.w);
    }
}

static void draw_view(double alpha)
{
    view_alpha = alpha;
    view = pc_draw_view(alpha, host_view_height());
    if (lights.w)
        draw_lights();
    view_dirty = 1;
}

/* The picture shown is one step behind, and slides from the step before to this one while the next one is due.
   One picture of the race was one step of it, at whatever speed the PC had: see docs/intentional-differences.md */
static void race_frame(void)
{
    static double due;
    double step = 1000.0 / opt.race_fps, left;

    if (now() - due > 200 || now() < due - 1000)
        due = now();                    /* the first one, or after a wait */
    due += step;
    if (!pc_draw_view) {
        do
            idle(due > now() ? due - now() : 0);
        while (now() < due);
        return;
    }
    pc_race_step();
    lights.w = 0;
    do {
        left = due - now();
        draw_view(left >= step ? 0 : left <= 0 ? 1 : 1 - left / step);
        poll();
        host_frame();
        pause_here();
    } while (now() < due);
    poll();
}

/* x, y is the bottom left corner on the screen */
void fg_vbpaste(int minx, int maxx, int miny, int maxy, int x, int y)
{
    static int area;
    int row;

    y -= maxy - miny;
    if (minx < 0) { x -= minx; minx = 0; }
    if (miny < 0) { y -= miny; miny = 0; }
    if (maxx >= vb_w) maxx = vb_w - 1;
    if (maxy >= vb_h) maxy = vb_h - 1;
    if (x + maxx - minx >= screen_w) maxx = minx + screen_w - 1 - x;
    if (y + maxy - miny >= screen_h) maxy = miny + screen_h - 1 - y;
    if (maxx < minx || maxy < miny || x < 0 || y < 0)
        return;
    for (row = miny; row <= maxy; row++)
        memcpy(screen + (y + row - miny) * screen_w + x, vb_bits + row * vb_w + minx, (size_t)(maxx - minx + 1));
    dirty = 1;
    if (opt.race_fps > 0 && maxx - minx >= 480 && maxx - minx < W - 1) {        /* new2io.c's view, and only that */
        race_frame();
        return;
    }
    if (view.pixels && maxx - minx == W - 1 && maxy - miny > 400)
        end_view();                     /* a whole new screen: the race is over */
    else if (view.pixels && x >= VIEW_X && x + maxx - minx < VIEW_X + view.w && y + maxy - miny < VIEW_H) {
        lights.x = x;
        lights.y = y;
        lights.w = maxx - minx + 1;
        lights.h = maxy - miny + 1;
        draw_view(1);
    }
    area += (maxx - minx + 1) * (maxy - miny + 1) * SCREEN_MS;
    if (area >= W * H) {
        int ms = area / (W * H);

        area -= ms * W * H;
        idle(ms);
    }
}

/* Lines, in the buffer. As Fastgraph's DRAW.ASM (RRRMENU.EXE 0x1f485) does it: always downward, and a tie
   steps in both directions; another order puts pixels elsewhere. */
static int line_x, line_y, line_colour;

void fg_setcolor(int c) { line_colour = c; }

void fg_move(int x, int y)
{
    line_x = x;
    line_y = y;
}

static void line_dot(int x, int y)
{
    if (x >= 0 && x < vb_w && y >= 0 && y < vb_h)
        vb_bits[y * vb_w + x] = (unsigned char)line_colour;
}

void fg_draw(int x2, int y2)
{
    int x = line_x, y = line_y, ex = x2, ey = y2, dx, dy, sx, e, n;

    line_x = x2;
    line_y = y2;
    if (ey < y) {
        ex = x, ey = y;
        x = x2, y = y2;
    }
    dx = abs(ex - x);
    dy = ey - y;
    sx = ex < x ? -1 : 1;
    line_dot(x, y);
    if (dx >= dy) {
        e = 2 * dy - dx;
        for (n = dx; n > 0; n--) {
            if (e >= 0) {
                y++;
                e -= 2 * dx;
            }
            e += 2 * dy;
            x += sx;
            line_dot(x, y);
        }
    } else {
        e = 2 * dx - dy;
        for (n = dy; n > 0; n--) {
            if (e >= 0) {
                x += sx;
                e -= 2 * dy;
            }
            e += 2 * dx;
            y++;
            line_dot(x, y);
        }
    }
}

int fg_getmode(void) { return video_mode; }

/* ---- the joystick (Fastgraph) ---------------------------------------------------------------- */

/* The page sends a controller as keys and pointer (source/input/gamepad.js), which works without any setup. The stick of
   the original's own joystick screen gets the first controller too, when there is one. */
static struct { int there, x, y, buttons; } stick;

EXPORT void pc_joystick(int there, int x, int y, int buttons)
{
    stick.there = there;
    stick.x = x;
    stick.y = y;
    stick.buttons = buttons;
}

int fg_initjoy(int n) { return n == 1 && stick.there ? 0 : -1; }

int fg_getxjoy(int n)
{
    idle(1);
    return n == 1 && stick.there ? 10 + stick.x : -1;       /* 10 to 266 */
}

int fg_getyjoy(int n)
{
    idle(1);
    return n == 1 && stick.there ? 10 + stick.y : -1;
}

/* 1: the first button, 2: the second */
int fg_button(int n)
{
    idle(1);                                /* the calibration waits in a loop until the button is up */
    return n == 1 && stick.there ? stick.buttons : 0;
}

/* ---- colours --------------------------------------------------------------------------------- */

/* rgb: 6 bits a colour, as the VGA's DAC takes them */
void fg_setdacs(int colour, int n, unsigned char *rgb)
{
    int i;

#define SIX(v) ((unsigned)(((v) & 63) * 255 + 31) / 63)     /* 0 to 63 on the DAC, as DOSBox shows it */
    for (i = 0; i < n && colour + i < 256; i++)
        dac[colour + i] = 0xff000000u | SIX(rgb[i * 3 + 2]) << 16 | SIX(rgb[i * 3 + 1]) << 8 | SIX(rgb[i * 3]);
    dirty = 1;
}

void fg_getdacs(int colour, int n, unsigned char *rgb)
{
    int i;

    for (i = 0; i < n && colour + i < 256; i++) {
        rgb[i * 3] = (unsigned char)(dac[colour + i] >> 2 & 63);
        rgb[i * 3 + 1] = (unsigned char)(dac[colour + i] >> 10 & 63);
        rgb[i * 3 + 2] = (unsigned char)(dac[colour + i] >> 18 & 63);
    }
}

/* fg_stall(n) waits n of the units of which fg_measure() says how many fit in a clock tick */
int fg_measure(void) { return 5500; }
void fg_stall(int n) { idle(n / 100 > 0 ? n / 100 : 1); }

/* the game's own screenshot keys (Alt-F8): not supported */
void fg_makepcx(int x0, int x1, int y0, int y1, char *name) { }
void fg_makegif(int x0, int x1, int y0, int y1, char *name) { }

/* ---- what the game's waiting loops call ------------------------------------------------------- */

int KEYISPRESSED(short key);            /* int9v2.c */
int track_busyp(int track);             /* dma6.c */

int dos_keyispressed(int key)
{
    static int calls;

    if (++calls % 64 == 0)              /* about once a round of a screen's loop */
        idle(1);
    return KEYISPRESSED((short)key);
}

int dos_track_busyp(int track)
{
    int busy = track_busyp(track);

    if (busy)
        idle(1);
    return busy;
}

/* Watcom's rand() */
static unsigned seed = 1;

void dos_srand(unsigned s)
{
    static unsigned more;

    /* The original seeds with the seconds, so there were 60 rounds of sums in a minute at most, and the same ones for
       every pupil who starts at the same second. */
    seed = opt.seed >= 0 ? (unsigned)opt.seed : s * 1000u + (unsigned)host_now() + more++ * 7919u;
}

int dos_rand(void)
{
    seed = seed * 0x41c64e6du + 0x3039;
    return (int)(seed >> 16 & 0x7fff);
}

/* the module player (tracker), which REKEN has but never starts */
short mod_stereo;
void mod_poll_song(int n) { }

/* gives a FILE a larger buffer (INTRO's /VBUF allows it): ours are in memory already */
void allow_vbuffer(int allowed) { }
int setvbuffersize(void *f, int size) { return 0; }

/* ---- the picture ------------------------------------------------------------------------------ */

static void colours(unsigned *to, const unsigned char *from, int n)
{
    while (n-- > 0)
        *to++ = dac[*from++] | 0xff000000u;
}

static void present(void)
{
    static unsigned rgba[W * H], *view_rgba;
    static int view_room;

    if (dirty)
        colours(rgba, screen, screen_w * screen_h);
    if (view.pixels) {
        if (view_room < view.w * view.h) {
            view_room = view.w * view.h;
            view_rgba = realloc(view_rgba, (size_t)view_room * sizeof *view_rgba);
        }
        colours(view_rgba, view.pixels, view.w * view.h);
    }
    dirty = view_dirty = 0;
    host_present(rgba, screen_w, screen_h, view.pixels ? view_rgba : NULL, view.w, view.h);
}

EXPORT const unsigned char *pc_screen(void) { return screen; }
EXPORT const unsigned *pc_colours(void) { return dac; }        /* 256 of them: red, green, blue, 0 */

/* 1: a text field is open, 2: a film plays, 4: Esc ends a sound or a wait, 8: the race's view is there, 16: the start
   lights are still on, 32: it waits for any key, which Esc gives up, 64: for the joystick, likewise, 128: for Enter */
EXPORT int pc_state(void)
{
    double t = now();

    return (t - typed_at < 300 ? 1 : 0) | (t - film_at < 500 ? 2 : 0) | (t - skip_at < 300 ? 4 : 0) | (view.pixels ? 8 : 0)
        | (lights.w ? 16 : 0) | (t - asked_at[0] < 300 ? 32 : 0) | (t - asked_at[1] < 300 ? 64 : 0) | (t - asked_at[2] < 300 ? 128 : 0);
}

/* The places a click does something: n times left, top, right, bottom, and the scan code a button stands for. n is at pc_areas(), the places after it. */
int pc_button_areas(short (*area)[5], int room);
int pc_more_areas(short (*area)[5], int room);
__attribute__((weak)) int pc_more_areas(short (*area)[5], int room) { return 0; }

EXPORT const short *pc_areas(void)
{
    static short found[1 + 120 * 5];

    found[0] = (short)pc_button_areas((short (*)[5])(found + 1), 100);
    found[0] += (short)pc_more_areas((short (*)[5])(found + 1 + found[0] * 5), 120 - found[0]);
    return found;
}

static void poll(void)
{
    static int busy, view_height;
    static double last;

    if (busy)
        return;
    busy = 1;
    send_keys();
    if (view.pixels && host_view_height() != view_height) {     /* the phone was turned */
        view_height = host_view_height();
        draw_view(view_alpha);
    }
    if ((dirty || view_dirty) && (view_dirty || now() - last >= 4 || now() < last)) {
        last = now();
        present();
    }
    run_card();
    busy = 0;
}

void pc_init(const struct pc_options *o)
{
    opt = *o;
}

#ifdef RACE_TRACE
void dospc_quit(void) { }
#endif

/* The game's exit(): 40 a race, 42 the menu, 43 the sums, 255 the end */
void dos_exit(int code)
{
    present();
    host_audio_stop();
    host_event("exit", code & 255);
    exit(code & 255);
}
