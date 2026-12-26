/* The port's own pictures of the race: as many as the display takes, between two steps of the game, at any height.
   It draws what MB_EXTRA_FAST_SCREEN_UPDATE (src/new2io.c) draws, in its order and with its colours, but every object
   and the camera on their way from the step before to this one. At the end of a step the picture is the original's,
   which tools/check-race-view.py compares. It only reads the game's data and never calls rand().

   What moves is followed by its object's number, never by its place in the drawing order. The game uses the number of an
   object that is gone for the next new one; `born` (from heap.c, port/patches) tells them apart. */
#include "rrr.h"
#include "../platform/pc.h"

void draw_bk_image_ptr(char *buf, int n, int x, int y, int pitch);         /* rctools.c */

#define OBJECTS 306
#define ACROSS 601              /* the original's view: 601 x 401 pixels at 20, 0 */
#define DOWN 401
#define FAR 90                  /* nothing in the game goes this many pixels in a step: it was put elsewhere */

int view_born[OBJECTS];         /* counts how often an object's number was given to a new one */

static struct place { int seen, born, x, y; } before[OBJECTS], here[OBJECTS];
static struct { int x, y; } camera[2];
static int steps;
static int faulty;              /* only tools/check-flicker.mjs: follow objects by their place in the drawing order, which is wrong */

/* the point of the picture that stays put when the picture changes (memimage's cx, cy) */
static void anchor(struct sprite *s, int *cx, int *cy)
{
    static int last;
    int i, k;

    for (i = 0; i < max_mem_image_ptr; i++) {
        k = (last + i) % max_mem_image_ptr;
        if (xvga_mem_images[k].img == s->img) {
            last = k;
            *cx = xvga_mem_images[k].cx;
            *cy = xvga_mem_images[k].cy;
            return;
        }
    }
    *cx = *cy = 0;
}

static int in_sight(struct sprite *s)
{
    return s->x > -s->w && s->y > -s->h && s->x < (int)map_x_size * 32 && s->y < (int)map_y_size * 40;
}

/* the game has done a step */
static void step(void)
{
    int i, cx, cy;

    memcpy(before, here, sizeof before);
    camera[0] = camera[1];
    camera[1].x = scroll_x;
    camera[1].y = scroll_y;
    if (!steps++ || abs(camera[1].x - camera[0].x) > FAR || abs(camera[1].y - camera[0].y) > FAR)
        camera[0] = camera[1];
    if (faulty) {
        static int was[OBJECTS], places;
        static struct place old[OBJECTS];
        int e, k;

        memcpy(old, before, sizeof old);
        for (k = 0, e = order_head; e >= 0 && k < OBJECTS; e = order[e].next, k++) {
            int n = order[e].sprite;

            if (n >= 0 && n < OBJECTS && k < places) {
                before[n] = old[was[k]];
                before[n].born = view_born[n];
            }
            was[k] = n < 0 || n >= OBJECTS ? 0 : n;
        }
        places = k;
    }
    for (i = 0; i < OBJECTS; i++) {
        struct sprite *s = &xvga_sprites[i];

        here[i].born = view_born[i];
        here[i].seen = xvga_objects[i].period != -1 && in_sight(s);
        if (!here[i].seen)
            continue;
        anchor(s, &cx, &cy);
        here[i].x = s->x + cx;
        here[i].y = s->y + cy;
        if (!before[i].seen || before[i].born != here[i].born || abs(here[i].x - before[i].x) > FAR
            || abs(here[i].y - before[i].y) > FAR)
            before[i] = here[i];
    }
}

static unsigned char *pixels;
static int across = ACROSS, down;

/* A tile of the map. The game makes a small program of every tile (rctools.c's compile_sprite) that writes it into a
   buffer as wide as the screen, so each one is unpacked once. */
static const unsigned char *tile_bits(int n)
{
    static unsigned char wide[40 * 640], *known[256];
    int row;

    if (!known[n]) {
        known[n] = malloc(32 * 40);
        draw_bk_image_ptr((char *)wide, n, 0, 0, 640);
        for (row = 0; row < 40; row++)
            memcpy(known[n] + row * 32, wide + row * 640, 32);
    }
    return known[n];
}

static void tile(int n, int x, int y)
{
    const unsigned char *bits = tile_bits(n);
    int x0 = x < 0 ? -x : 0, x1 = x + 32 > across ? across - x : 32, row;

    if (x1 <= x0)
        return;
    for (row = y < 0 ? -y : 0; row < 40 && y + row < down; row++)
        memcpy(pixels + (y + row) * across + x + x0, bits + row * 32 + x0, (size_t)(x1 - x0));
}

static void sprite(struct sprite *s, int x, int y)
{
    int x0 = x < 0 ? -x : 0, x1 = x + s->w > across ? across - x : s->w;
    int y0 = y < 0 ? -y : 0, y1 = y + s->h > down ? down - y : s->h;
    int times = s->mode == 4 ? 3 : s->mode == 5 ? 2 : s->mode == 6 ? 1 : 0;     /* the switch in new2io.c falls through */
    int row, col, n;

    for (row = y0; row < y1; row++) {
        const unsigned char *from = (const unsigned char *)s->img + row * s->w;
        unsigned char *to = pixels + (y + row) * across + x;

        for (col = x0; col < x1; col++) {
            if (from[col] == 0xff)
                continue;
            if (!times)
                to[col] = from[col];
            else
                for (n = 0; n < times; n++)
                    to[col] = trans[to[col] << 8 | from[col]];
        }
    }
}

static double between(int a, int b, double alpha) { return a + (b - a) * alpha; }

static int view_at[2];         /* the point of the track at the picture's left top */

static struct pc_view draw(double alpha, int height)
{
    static int room;
    struct pc_view v;
    double cx = between(camera[0].x, camera[1].x, alpha), cy = between(camera[0].y, camera[1].y, alpha);
    int most = (int)map_y_size * 40, top, left, extra, e, n, row, col, ax, ay;

    down = height < DOWN ? DOWN : height > most ? most : height;
    if (room < down) {
        room = down;
        pixels = realloc(pixels, (size_t)(across * room));
    }
    /* A taller view: the car a little below the middle, as far as the track goes */
    extra = (down - DOWN) * 11 / 20;
    cy -= extra;
    if (cy > most - down)
        cy = most - down;
    if (cy < 0)
        cy = 0;
    left = (int)ceil(cx - 0.5);
    top = (int)ceil(cy - 0.5);
    view_at[0] = left;
    view_at[1] = top;
    for (row = top / 40; row * 40 < top + down; row++)
        for (col = left / 32; col * 32 < left + across; col++)
            if (row < (int)map_y_size && col < (int)map_x_size)
                tile(xvga_map[(row * map_x_size + col) * 6], col * 32 - left, row * 40 - top);
    for (e = order_head; e >= 0; e = order[e].next) {
        struct sprite *s;

        n = order[e].sprite;
        if (n < 0 || n >= OBJECTS || !here[n].seen)
            continue;
        s = &xvga_sprites[n];
        ax = here[n].x - s->x;
        ay = here[n].y - s->y;
        /* the place on the screen is rounded, not the one on the track, so that a car the camera follows stays still */
        sprite(s, (int)floor(between(before[n].x, here[n].x, alpha) - ax - cx + 0.5),
               (int)floor(between(before[n].y, here[n].y, alpha) - ay - cy + 0.5));
    }
    v.pixels = pixels;
    v.w = across;
    v.h = down;
    v.shift = scroll_y - top;
    return v;
}

void pc_race_view(void)
{
    pc_draw_view = draw;
    pc_race_step = step;
}

/* For tools/check-flicker.mjs: the picture at any moment of the step: its pixels, width, height and place on the track. */
__attribute__((used)) int *pc_check_view(double alpha, int height)
{
    static int out[5];
    struct pc_view v = draw(alpha, height);

    out[0] = (int)(size_t)v.pixels; out[1] = v.w; out[2] = v.h; out[3] = view_at[0]; out[4] = view_at[1];
    return out;
}

/* For tools/capture-screens.mjs, like tools/finish-original.py for the original: a racer is at the finish line. */
__attribute__((used)) void pc_check_finish(int racer)
{
    *(racer == 0 ? &finished0 : racer == 1 ? &finished2 : &finished4) = 1;
}

__attribute__((used)) void pc_check_fault(int on) { faulty = on; }

/* For the checks: per racer x, y, z, speed, heading, fuel, damage, boosts, rockets, waypoint, finished; then the route of the
   third one, which a driver can follow: how many points, and x, y of each. In whole pixels of the track. */
__attribute__((used)) int *pc_race_state(void)
{
    static int out[3 * 11 + 2 + 400];
    int at[3], over[3], i, *p = out;

    at[0] = waypoint_index0; at[1] = waypoint_index2; at[2] = waypoint_index4;
    over[0] = finished0; over[1] = finished2; over[2] = finished4;
    for (i = 0; i < 3; i++) {
        struct body *b = &bodies[i * 2];
        struct stats *s = &stats[i];

        *p++ = b->x >> 16; *p++ = b->y >> 16; *p++ = b->z >> 16; *p++ = b->speed >> 8; *p++ = s->heading;
        *p++ = s->fuel >> 16; *p++ = s->damage; *p++ = s->boosts; *p++ = s->rockets; *p++ = at[i]; *p++ = over[i];
    }
    *p++ = steps;
    *p++ = waypoint_count4 < 200 ? waypoint_count4 : 200;
    for (i = 0; i < waypoint_count4 && i < 200; i++) {
        *p++ = waypoint4[i].x >> 16;
        *p++ = waypoint4[i].y >> 16;
    }
    return out;
}
