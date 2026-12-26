/* rrrm.h: RRRM.EXE, the menu program of the German edition, RedCats Rasendes Rechenrennen (1997).
   Decompiled for this port from the program on the German disc. It has no debug info: the module names come from its
   own messages, the names of functions and variables are ours, or the Dutch programs' for the same code.
   The libraries below it (screen, sound, mouse, forms) are those of RRRMENU.EXE: ../redcat-rrr/src/lib/.
   #ifdef PORT marks what differs from the original; every place says why. */
#include "rrrmenu.h"

/* ---- tables (data.c) ---- */
struct special_key { int key, code; };              /* a key with a fixed meaning, and what read_keys returns for it */
#define KEY_HOME  -10
#define KEY_END   -9
#define KEY_UP    -6
#define KEY_DOWN  -5
#define KEY_ENTER -2
#define KEY_ESC   -1

struct font {                                       /* 0x54 bytes */
    int  type;                                      /* 1: a set of characters (.img), 0: a .fnt file */
    char *name;
    intptr_t handle;                                /* +8: struct ascii_set * or the number of the .fnt */
    int  fg, bk;                                    /* +0xc */
    int  shades[16];                                /* +0x14: the colours of its soft edges; -1 ends the list */
};
enum { FONT_SMALL, FONT_SANS, FONT_ASCII42, FONT_XSMALL, FONT_18, FONT_23 };

struct argument { char *name; int given; };
enum { ARG_DAVILEX = 0, ARG_V = 4, ARG_MENU = 6, ARG_NM = 14, ARG_M = 15, ARG_VBUF = 16 };

struct help { int anim, step, x, y, sample, w, h; };        /* anim -1: only light up the area */
struct area { int x, y, w, h; };
struct module_place { short x, y, tick_x, tick_y; };
struct key_name { int key; char *name; };
struct key_place { int x, y, w, h; char *name; int key; };

extern char *cd_errors[4];
extern struct special_key special_keys[14];
extern char *snd_filenames[73];
extern struct font fonts[6];
extern struct anim anims[];
extern int  anims_main[], anims_start[], anims_mouse[], anims_score[], anims_bediening[], anims_opties[], anims_naam[],
            anims_melding[], anims_vraag[];
extern struct argument arguments[17];
extern int  worlds_of_groep[6], race_tracks[6][5], world_modules[6][4];
extern short main_keys[8], start_keys[14], wissel_keys[14], score_keys[1], bediening_keys[6], opties_keys[11];
extern struct button main_buttons[], start_buttons[], wissel_buttons[], score_buttons[], bediening_buttons[],
            opties_buttons[], naam_buttons[], vraag_buttons[], melding_buttons[];
extern struct help main_help[], start_help[], wissel_help[], bediening_help[], opties_help[];
extern int  world_speech[6], start_speech[5];
extern struct module_place module_places[6][4];
extern struct area slot_places[10], score_places[10], message_place[1], joy_places[2];
extern char *score_pictures[6];
extern struct key_name key_names[46];
extern struct key_place key_places[6];

/* ---- what the program keeps in files ---- */
struct control {                                    /* CTRL.RRR and C%d.SVE, 0x64194 */
    int device;                                     /* 0 keyboard, 1 joystick */
    int calibrated;
    int unused08;                                   /* 1 */
    int x1, x2, y1, y2;                             /* +0xc: the edges of the joystick */
    int joy_rocket, joy_boost;                      /* +0x1c: its buttons, 1 or 2 */
    int unused24[6];
    int keys[6];                                    /* +0x3c: left, right, up, down, rocket, boost */
};
struct options {                                    /* OPTIE.RRR and O%d.SVE, 0x641e8 */
    int groep;                                      /* minus 3 */
    int unused04;                                   /* 1 */
    int sound;                                      /* 0 all, 1 effects, 2 nothing */
};
struct slot {                                       /* a player in SLOT.RRR, 0x641f4 */
    char  name[24];
    int   points[3];
    unsigned short unused24, groep;                 /* +0x24, +0x26: minus 3 */
    unsigned short overdracht1c;                    /* +0x28 */
    short used;                                     /* +0x2a */
    short last_played;
    char  opties_file[13], control_file[13], info_file[13];
    unsigned short stage, world;                    /* +0x55 */
    unsigned short boosts, rockets;
};
struct score {                                      /* SCORE.RRR, 0x64598; one more to sort in a new one */
    char name[24];
    int  world, groep, points, is_new;
};
extern struct control control;
extern struct options options;
extern struct slot slots[10];
extern struct score scores[11];
extern int current_slot;                            /* 0x56500 */
extern int joystick_ok;                             /* 0x564fc */
extern int mouse_ok;                                /* 0x55c8c */
extern int error;                                   /* 0x63ffc: 1000 cannot open, 2000 no memory */
extern int show_intro[4];                           /* 0x63fec: set and never read */
extern int new_player;                              /* 0x64000: set and never read */

/* ---- graphics.c ---- */
void init_video(int argc, char **argv, int driver);
void init_screen(void);
void init_pictures(void);
void init_mouse(void);
int  set_key_wait(int no_wait);
int  wait_key_up(short *keys, int code);
int  read_keys(short *keys, int n);
void close_menu(void);
void show_picture(char *name);
void load_picture(char *name);
void fade_in_picture(char *name);
void fade_out(void);
int  check_frame(int n, char *file, int line);
void draw_anim(int anim, int step, int x, int y);
void buffer_draw_anim(int anim, int step, int x, int y);
void restore_anim(int anim, int step, int x, int y);
void buffer_print(int x, int y, char *fmt, ...);
void draw_button(struct button b, int state);
void buffer_draw_button(struct button b, int state);
void restore_area(int x, int y, int w, int h);
void grey_screen(void);
void open_menu(struct button *buttons);

/* ---- sndman.c, sound.c ---- */
int  install_sound_manager(int argc, char **argv);
void install_sound(int argc, char **argv);
int  poll(void);
int  idle_step(void);
void stop_speech(void);
void wait_speech(void);
int  wait_speech_or_key(void);
void play(int sample);
char *error_text(int e);
void disk_full(void);
void outro(void);
void intro_seen(void);
void intro_wanted(void);

/* ---- fileio.c ---- */
int  file_exists(char *name);
int  file_size(char *name);
int  load_raw(void *p, int size, char *name);
void init_files(void);
int  save_data(char *tag, short version, void *p, int size, char *name);
int  check_file(char *name, char *tag, short version);
int  load_data(void *p, char *name, char *tag, short version, int size);

/* ---- text.c, font.c ---- */
void load_fonts(void);
void free_fonts(void);
void print_wrapped_in(int font, int x, int y, int xmax, char *fmt, ...);
void print_in(int font, int x, int y, int w, char *fmt, ...);
void screen_print_in(int font, int x, int y, int w, char *fmt, ...);
void print_at(int font, int x, int y, char *fmt, ...);
void screen_print_at(int font, int x, int y, char *fmt, ...);
struct font get_font(void);
void set_font(struct font f);
void shade_font(struct font *f, int bk);
struct font coloured(int font, int fg, int bk, int shade1, int shade2);
int  fnt_load(char *name);
void fnt_free(int n);
void fnt_recolour(int n, unsigned char from, unsigned char to);
int  fnt_width(int n, char *s);
int  fnt_height(int n, unsigned char c);
void fnt_print(int n, int x, int y, char *s);
void fnt_buffer_print(int n, int x, int y, char *s);

/* ---- menuanim.c ---- */
int  init_menu_anims(void);
int  use_anims(int *list);
void parse_arguments(int argc, char **argv);

/* ---- control.c, optie.c, gameinfo.c, infio.c, slot.c, score.c ---- */
int  load_control(char *name);
int  save_control(char *name);
void init_control(void);
int  load_options(char *name);
int  save_options(char *name);
void init_options(void);
int  load_gameinfo(char *name);
int  save_gameinfo(char *name);
void slot_to_overdracht(void);
void reset_player(int slot);
void default_overdracht(void);
void back_from_game(void);
void write_overdracht(void);
int  read_overdracht(void);
int  next_module(int world, int groep);
int  check_slot(int n, char *file, int line);
void init_slots(void);
void save_slots(void);
void load_player(int slot);
void save_player(int slot);
void delete_player(int slot);
int  last_player(void);
void init_scores(void);
void save_scores(void);
int  new_score_row(void);
int  add_score(char *name, int points, int world, int groep);

/* ---- the windows and screens ---- */
int  ask_name(char *name, int size);
int  ask_yes_no(char *fmt, ...);
void warning(char *fmt, ...);
void show_help(struct help *h, int sound);
void start_race(void);
int  main_menu(int welcome);
int  start_screen(int welcome);
int  change_player_screen(void);
int  score_screen(void);
int  new_score_screen(int row);
int  control_screen(void);
int  options_screen(void);

/* the libraries' */
void fg_initpm(void);
extern unsigned char xvga_lib_pal[768];
void set_mouse_hotspot(int x, int y);
int  fg_mouseini(void);
int  fg_vbinit(void);
void fg_vbpaste(int x1, int x2, int y1, int y2, int x, int y);
int  disable_vb(void);
int  enable_vb(void);
void xvga_restore_screen(void);
void restore_blt_char(int x, int y, int w, int h);
void DEACTIVATE_BUTTONS(void);
void EMPTY_KEY_BUFFER(void);
void FADE_AWAY(unsigned char *pal, short colours, short steps);
void FADE_IN(unsigned char *pal, short colours, short steps);
void xvga_set_palette(unsigned char *rgb, int n, int colour);
int  save_pcx_file(char *name);
void init_mem_button(struct button *b);
void flush_snd_buffs(void);
int  get_frequency_file(char *name);
void set_snd_interval(int n);
int  get_buffer_play_smack(char *buf, char *name, int flags);
int  get_buffer_play_smack_xy(char *buf, unsigned left, unsigned top, unsigned pitch, unsigned height, char *name, int flags);
void buffer_play_smack_xy(char *buf, unsigned left, unsigned top, unsigned pitch, unsigned height, char *name, int flags);
void buffer_play_smack_sound_xy(char *buf, unsigned left, unsigned top, unsigned pitch, unsigned height, char *name, int flags,
        int track, int sample);
int  stricmp(const char *a, const char *b);
#ifdef PORT
int  dos_remove(const char *name);
#define remove(name) dos_remove(name)
int  dos_ftell(FILE *f);
#undef ftell
#define ftell dos_ftell
#define _vsnprintf vsnprintf
#define _snprintf snprintf
#endif
