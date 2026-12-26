/* data.c: the tables of RRRM.EXE. Written by tools/decomp/make_rrrm_data.py from the program itself; the names are ours.
   Texts are in DOS code page 437: \201 u-umlaut, \204 a-umlaut, \224 o-umlaut, \341 sharp s. */
#include "rrrm.h"

/* 0x55c00 */
char *cd_errors[4] = {
    "CD-ROM nicht gefunden!",
    "Falsche CD-ROM gefunden!",
    "\007fatale Fehler: %s\012",
    "Das program konnte nicht weitermachen wegen dem folgenden Fehler: \012"
};

/* 0x55c10 */
struct special_key special_keys[14] = {
    { 15, -14 },
    { 57, -13 },
    { 83, -12 },
    { 82, -11 },
    { 71, -10 },
    { 79, -9 },
    { 73, -8 },
    { 81, -7 },
    { 80, -5 },
    { 75, -4 },
    { 77, -3 },
    { 72, -6 },
    { 28, -2 },
    { 1, -1 },
};

/* 0x55cae */
char *snd_filenames[73] = {
    "outtro.wav",
    "click1.wav",
    "click2.wav",
    "click3.wav",
    "warn.wav",
    "FINISH.WAV",
    "RC0.wav",
    "Butch.wav",
    "RedCat2.wav",
    "RRR06.WAV",
    "RRR07.WAV",
    "RRR05.WAV",
    "RRR03.WAV",
    "RRR04.WAV",
    "RRR44.wav",
    "RRR45.wav",
    "RRR43.wav",
    "RRR34.wav",
    "RRR33.wav",
    "RRR37.wav",
    "RRR38.wav",
    "RRR39.wav",
    "RRR40.wav",
    "RRR41.wav",
    "RRR42.wav",
    "RRR28.wav",
    "RRR29.WAV",
    "RRR32.wav",
    "RRR30.wav",
    "RRR31.wav",
    "RRR25.wav",
    "RRR26.WAV",
    "RRR27.wav",
    "RRR24.wav",
    "RRR11.wav",
    "RRR12.wav",
    "RRR13.wav",
    "RRR15.wav",
    "RRR14.wav",
    "RRR23.wav",
    "RRR10.wav",
    "RRR16.wav",
    "RRR17.wav",
    "RRR18.wav",
    "RRR19.wav",
    "RRR20.wav",
    "RRR21.wav",
    "RRR22.wav",
    "RRR47.wav",
    "RRR48.wav",
    "RRR49.wav",
    "RRR50.wav",
    "RRR51.wav",
    "RRR56.wav",
    "RRR56.wav",
    "RRR56.wav",
    "RRR56.wav",
    "RRR56.wav",
    "RRR46.wav",
    "RRR57.wav",
    "RRR46.wav",
    "RRR059.wav",
    "RRR059.wav",
    "RRR011.WAV",
    "RRR02.WAV",
    "RRR03.WAV",
    "RRR04.WAV",
    "RRR05.WAV",
    "RRR06.WAV",
    "RRR07.WAV",
    "RRR08.WAV",
    "RRR09.WAV",
    "RRR10.WAV"
};

/* 0x55e8c: type (1 a set of characters, 0 a .fnt), file, handle, colour, background, shades (-1 ends) */
struct font fonts[6] = {
    { 1, "Small.img", 0, 252, 255, { 253, -1 } },
    { 1, "SansCond.img", 0, 252, 255, { 253, -1 } },
    { 1, "ascii42.img", 0, 252, 255, { 253, -1 } },
    { 1, "xsmall.img", 0, 200, 201, { 253, -1 } },
    { 0, "dc_18.fnt", 0, 252, 255, { 253, 254, -1 } },
    { 0, "dc_23.fnt", 0, 252, 255, { 253, 254, -1 } },
};

/* 0x5622c */
int anims_main[] = { 2, 7, 13, 20, 4, 15, 16, 17, 19, 18, 21, 22, 23, -1 };

/* 0x56264 */
int anims_start[] = { 14, 12, 9, 5, 6, 3, -1 };

/* 0x56280 */
int anims_mouse[] = { 0, 1, -1 };

/* 0x5628c */
int anims_score[] = { 41, 42, 8, 24, -1 };

/* 0x562a0 */
int anims_bediening[] = { 33, 32, 10, 31, 28, 29, 30, 24, 25, -1 };

/* 0x562c8 */
int anims_opties[] = { 11, 27, 26, 24, 25, -1 };

/* 0x562e0 */
int anims_naam[] = { 39, 40, 35, 36, -1 };

/* 0x562f4 */
int anims_melding[] = { 39, 34, -1 };

/* 0x56300 */
int anims_vraag[] = { 37, 38, 35, -1 };

/* 0x56310 and the pictures of every step before it */
static struct step steps0[] = { { 2, 77 } };
static struct step steps1[] = { { 2, 76 } };
static struct step steps2[] = { { 2, 91 }, { 2, 92 }, { 2, 93 }, { 2, 94 } };
static struct step steps3[] = { { 2, 25 }, { 2, 26 } };
static struct step steps4[] = { { 2, 23 }, { 2, 24 } };
static struct step steps5[] = { { 2, 99 }, { 2, 100 } };
static struct step steps6[] = { { 2, 68 }, { 2, 69 } };
static struct step steps7[] = { { 2, 22 } };
static struct step steps8[] = { { 2, 95 }, { 2, 96 } };
static struct step steps9[] = { { 2, 97 }, { 2, 98 } };
static struct step steps10[] = { { 2, 45 }, { 2, 46 } };
static struct step steps11[] = { { 2, 45 }, { 2, 46 } };
static struct step steps12[] = { { 2, 43 }, { 2, 44 } };
static struct step steps13[] = { { 2, 41 }, { 2, 42 } };
static struct step steps14[] = { { 2, 78 }, { 2, 79 } };
static struct step steps15[] = { { 2, 89 }, { 2, 90 } };
static struct step steps16[] = { { 2, 5 }, { 2, 6 } };
static struct step steps17[] = { { 2, 74 }, { 2, 75 } };
static struct step steps18[] = { { 2, 80 }, { 2, 81 } };
static struct step steps19[] = { { 2, 72 }, { 2, 73 } };
static struct step steps20[] = { { 2, 64 }, { 2, 65 } };
static struct step steps21[] = { { 2, 103 }, { 2, 104 } };
static struct step steps22[] = { { 2, 101 }, { 2, 102 } };
static struct step steps23[] = { { 2, 56 }, { 2, 57 }, { 2, 58 }, { 2, 59 }, { 2, 60 }, { 2, 61 } };
static struct step steps24[] = { { 2, 66 }, { 2, 67 } };
static struct step steps25[] = { { 2, 1 }, { 2, 2 } };
static struct step steps26[] = { { 2, 86 }, { 2, 87 }, { 2, 88 } };
static struct step steps27[] = { { 2, 27 }, { 2, 28 }, { 2, 29 }, { 2, 30 }, { 2, 31 }, { 2, 32 }, { 2, 33 }, { 2, 34 }, { 2, 35 }, { 2, 36 }, { 2, 37 }, { 2, 38 } };
static struct step steps28[] = { { 2, 48 }, { 2, 49 } };
static struct step steps29[] = { { 2, 82 }, { 2, 83 } };
static struct step steps30[] = { { 2, 84 }, { 2, 85 } };
static struct step steps31[] = { { 2, 53 }, { 2, 54 } };
static struct step steps32[] = { { 2, 7 }, { 2, 8 } };
static struct step steps33[] = { { 2, 10 }, { 2, 11 }, { 2, 12 }, { 2, 13 }, { 2, 14 }, { 2, 15 }, { 2, 16 }, { 2, 17 }, { 2, 18 }, { 2, 19 }, { 2, 20 }, { 2, 21 } };
static struct step steps34[] = { { 2, 106 } };
static struct step steps35[] = { { 2, 105 } };
static struct step steps36[] = { { 2, 47 } };
static struct step steps37[] = { { 2, 50 }, { 2, 51 } };
static struct step steps38[] = { { 2, 62 }, { 2, 63 } };
static struct step steps39[] = { { 2, 70 }, { 2, 71 } };
static struct step steps40[] = { { 2, 3 }, { 2, 4 } };
static struct step steps41[] = { { 2, 52 } };
static struct step steps42[] = { { 2, 9 } };
struct anim anims[] = {
    { 1, 1, steps0 },
    { 1, 1, steps1 },
    { 4, 1, steps2 },
    { 2, 1, steps3 },
    { 2, 1, steps4 },
    { 2, 1, steps5 },
    { 2, 1, steps6 },
    { 1, 1, steps7 },
    { 2, 1, steps8 },
    { 2, 1, steps9 },
    { 2, 1, steps10 },
    { 2, 1, steps11 },
    { 2, 1, steps12 },
    { 2, 1, steps13 },
    { 2, 1, steps14 },
    { 2, 1, steps15 },
    { 2, 1, steps16 },
    { 2, 1, steps17 },
    { 2, 1, steps18 },
    { 2, 1, steps19 },
    { 2, 1, steps20 },
    { 2, 1, steps21 },
    { 2, 1, steps22 },
    { 6, 1, steps23 },
    { 2, 1, steps24 },
    { 2, 1, steps25 },
    { 3, 1, steps26 },
    { 12, 1, steps27 },
    { 2, 1, steps28 },
    { 2, 1, steps29 },
    { 2, 1, steps30 },
    { 2, 1, steps31 },
    { 2, 1, steps32 },
    { 12, 1, steps33 },
    { 1, 1, steps34 },
    { 1, 1, steps35 },
    { 1, 1, steps36 },
    { 2, 1, steps37 },
    { 2, 1, steps38 },
    { 2, 1, steps39 },
    { 2, 1, steps40 },
    { 1, 1, steps41 },
    { 1, 1, steps42 },
    { -1, 0, NULL }
};

/* 0x56474 */
struct argument arguments[17] = {
    { "/DAVILEX", 0 },
    { "/MINIMUM", 0 },
    { "/4", 0 },
    { "/5", 0 },
    { "/V", 0 },
    { "/NOSOUND", 0 },
    { "/MENU", 0 },
    { "/NOINTRO", 0 },
    { "/RESULT", 0 },
    { "/MBRK", 0 },
    { "/FAST", 0 },
    { "/M0", 0 },
    { "/M1", 0 },
    { "/M2", 0 },
    { "/NM", 0 },
    { "/M", 0 },
    { "/VBUF", 0 },
};

/* 0x56504 */
int worlds_of_groep[6] = { 4, 4, 5, 5, 5, 6 };

/* 0x56528 */
int race_tracks[6][5] = {
    { 1, 2, 0, 3, 0 },
    { 4, 0, 5, 6, 0 },
    { 7, 8, 9, 10, 0 },
    { 11, 12, 0, 13, 14 },
    { 15, 0, 16, 17, 18 },
    { 19, 20, 21, 22, 23 },
};

/* 0x565a0 */
int world_modules[6][4] = {
    { 1, 0, 1, 0 },
    { 0, 1, 1, 0 },
    { 1, 1, 1, 0 },
    { 1, 0, 1, 1 },
    { 0, 1, 1, 1 },
    { 1, 1, 1, 1 },
};

/* 0x56600 */
char *somnaam[5] = {
    "Praktisch Rechnen",
    "Was ist wahr?",
    "Memory",
    "Gro\341e Nummernspiel",
    ""
};

/* 0x56614 */
char *racenames[6] = {
    "Das Willkommensrennen",
    "Die Felsenebene",
    "Die Autobahn",
    "Die R\204tselschlucht",
    "Das Kakteental",
    "Die Letzte Chance"
};

/* 0x56630 */
short main_keys[8] = { 18, 31, 48, 24, 49, 25, 22, 23 };

/* 0x56640 */
struct button main_buttons[] = {
    { 4, 4, 18, 0, 7, 9, 0, 0, NULL },
    { 15, 4, 31, 0, 21, 71, 0, 0, NULL },
    { 16, 4, 48, 0, 21, 134, 0, 0, NULL },
    { 17, 4, 24, 0, 21, 196, 0, 0, NULL },
    { 19, 4, 49, 0, 21, 258, 0, 0, NULL },
    { 18, 4, 25, 0, 21, 320, 0, 0, NULL },
    { 20, 4, 22, 0, 21, 383, 0, 0, NULL },
    { 13, 4, 23, 0, 564, 9, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x56706 */
struct help main_help[] = {
    { -1, 0, 267, 72, 41, 350, 373 },
    { -1, 0, 267, 178, 45, 351, 264 },
    { -1, 0, 277, 83, 42, 333, 27 },
    { -1, 0, 277, 112, 43, 126, 27 },
    { -1, 0, 415, 112, 44, 195, 27 },
    { -1, 0, 277, 141, 47, 333, 27 },
    { 15, 0, 21, 71, 34, 0, 0 },
    { 16, 0, 21, 134, 35, 0, 0 },
    { 17, 0, 21, 196, 36, 0, 0 },
    { 19, 0, 21, 258, 37, 0, 0 },
    { 18, 0, 21, 320, 38, 0, 0 },
    { 20, 0, 21, 383, 39, 0, 0 },
    { 4, 0, 7, 9, 33, 0, 0 },
    { -1, -1, -1, -1, -1, 0, 0 },
};

/* 0x5688e */
int world_speech[6] = { 48, 49, 50, 51, 52, 53 };

/* 0x568a6 */
int start_speech[5] = { 58, 59, 60, 61, 62 };

/* 0x568ba: for every module of a world where its name and its tick go */
struct module_place module_places[6][4] = {
    { { 450, 302, 383, 290 }, { 450, 344, 410, 336 }, { -1, -1, 0, 0 }, { -1, -1, 0, 0 } },
    { { 450, 260, 338, 271 }, { 450, 302, 371, 330 }, { 450, 344, 339, 370 }, { -1, -1, 0, 0 } },
    { { 450, 260, 338, 271 }, { 450, 302, 371, 330 }, { 450, 344, 339, 370 }, { -1, -1, 0, 0 } },
    { { 450, 260, 338, 271 }, { 450, 302, 371, 330 }, { 450, 344, 339, 370 }, { -1, -1, 0, 0 } },
    { { 450, 260, 338, 271 }, { 450, 302, 371, 330 }, { 450, 344, 339, 370 }, { -1, -1, 0, 0 } },
    { { 450, 259, 410, 269 }, { 450, 299, 350, 263 }, { 450, 339, 418, 350 }, { 450, 379, 372, 334 } },
};

/* 0x56980 */
short start_keys[14] = { 18, 38, 24, 23, 11, 2, 3, 4, 5, 6, 7, 8, 9, 10 };

/* 0x5699c */
struct button start_buttons[] = {
    { 3, 4, 18, 0, 7, 5, 0, 0, NULL },
    { 5, 4, 38, 0, 290, 417, 0, 0, NULL },
    { 6, 4, 24, 0, 153, 417, 0, 0, NULL },
    { 12, 4, 23, 0, 564, 5, 0, 0, NULL },
    { 1, 5, 11, 0, 93, 135, 465, 160, NULL },
    { 1, 5, 2, 0, 93, 160, 465, 185, NULL },
    { 1, 5, 3, 0, 93, 185, 465, 210, NULL },
    { 1, 5, 4, 0, 93, 210, 465, 235, NULL },
    { 1, 5, 5, 0, 93, 235, 465, 260, NULL },
    { 1, 5, 6, 0, 93, 260, 465, 285, NULL },
    { 1, 5, 7, 0, 93, 285, 465, 310, NULL },
    { 1, 5, 8, 0, 93, 310, 465, 335, NULL },
    { 1, 5, 9, 0, 93, 335, 465, 360, NULL },
    { 1, 5, 10, 0, 93, 360, 465, 385, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x56ae6 */
short wissel_keys[14] = { 44, 38, 24, 23, 11, 2, 3, 4, 5, 6, 7, 8, 9, 10 };

/* 0x56b02 */
struct button wissel_buttons[] = {
    { 9, 4, 44, 0, 524, 412, 0, 0, NULL },
    { 5, 4, 38, 0, 290, 417, 0, 0, NULL },
    { 6, 4, 24, 0, 153, 417, 0, 0, NULL },
    { 12, 4, 23, 0, 564, 5, 0, 0, NULL },
    { 1, 5, 11, 0, 93, 135, 465, 160, NULL },
    { 1, 5, 2, 0, 93, 160, 465, 185, NULL },
    { 1, 5, 3, 0, 93, 185, 465, 210, NULL },
    { 1, 5, 4, 0, 93, 210, 465, 235, NULL },
    { 1, 5, 5, 0, 93, 235, 465, 260, NULL },
    { 1, 5, 6, 0, 93, 260, 465, 285, NULL },
    { 1, 5, 7, 0, 93, 285, 465, 310, NULL },
    { 1, 5, 8, 0, 93, 310, 465, 335, NULL },
    { 1, 5, 9, 0, 93, 335, 465, 360, NULL },
    { 1, 5, 10, 0, 93, 360, 465, 385, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x56c4c */
struct help start_help[] = {
    { -1, 0, 93, 135, 12, 372, 25 },
    { -1, 0, 93, 135, 13, 372, 25 },
    { 5, 0, 290, 417, 10, 0, 0 },
    { 6, 0, 153, 417, 11, 0, 0 },
    { 3, 0, 7, 5, 9, 0, 0 },
    { -1, -1, -1, -1, -1, 0, 0 },
};

/* 0x56cf4 */
struct help wissel_help[] = {
    { -1, 0, 93, 135, 12, 372, 19 },
    { -1, 0, 93, 135, 13, 372, 19 },
    { 5, 0, 290, 417, 10, 0, 0 },
    { 6, 0, 153, 417, 11, 0, 0 },
    { -1, -1, -1, -1, -1, 0, 0 },
};

/* 0x56d80 */
struct area slot_places[10] = {
    { 93, 135, 372, 25 },
    { 93, 160, 372, 25 },
    { 93, 185, 372, 25 },
    { 93, 210, 372, 25 },
    { 93, 235, 372, 25 },
    { 93, 260, 372, 25 },
    { 93, 285, 372, 25 },
    { 93, 310, 372, 25 },
    { 93, 335, 372, 25 },
    { 93, 360, 372, 25 },
};

/* 0x56e24 */
short score_keys[1] = { 44 };

/* 0x56e26 */
struct button score_buttons[] = {
    { 8, 4, 44, 0, 497, 397, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x56e52 */
struct area score_places[10] = {
    { 0, 127, 640, 24 },
    { 0, 151, 640, 24 },
    { 0, 175, 640, 24 },
    { 0, 199, 640, 24 },
    { 0, 223, 640, 24 },
    { 0, 247, 640, 24 },
    { 0, 271, 640, 24 },
    { 0, 295, 640, 24 },
    { 0, 319, 640, 24 },
    { 0, 343, 640, 24 },
};

/* 0x56ef2 */
char *score_pictures[6] = {
    "sbg0.pcx",
    "sbg1.pcx",
    "sbg2.pcx",
    "sbg3.pcx",
    "sbg4.pcx",
    "sbg5.pcx"
};

/* 0x56f0c */
short bediening_keys[6] = { 24, 30, 20, 36, 18, 23 };

/* 0x56f18 */
struct button bediening_buttons[] = {
    { 24, 4, 24, 0, 458, 342, 0, 0, NULL },
    { 25, 4, 30, 0, 458, 408, 0, 0, NULL },
    { 30, 4, 20, 0, 511, 275, 0, 0, NULL },
    { 29, 4, 36, 0, 380, 275, 0, 0, NULL },
    { 28, 4, 18, 0, 262, 402, 0, 0, NULL },
    { 10, 4, 23, 0, 564, 5, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x56fb2 */
struct help bediening_help[] = {
    { 30, 0, 511, 275, 25, 0, 0 },
    { 29, 0, 380, 275, 26, 0, 0 },
    { 28, 0, 262, 402, 27, 0, 0 },
    { 24, 0, 458, 342, 28, 0, 0 },
    { 25, 0, 458, 408, 29, 0, 0 },
    { -1, -1, -1, -1, -1, 0, 0 },
};

/* 0x5705a */
struct area message_place[1] = {
    { 70, 61, 510, 25 },
};

/* 0x5706a */
struct key_name key_names[46] = {
    { -1, "   " },
    { 30, " A " },
    { 48, " B " },
    { 46, " C " },
    { 32, " D " },
    { 18, " E " },
    { 33, " F " },
    { 34, " G " },
    { 35, " H " },
    { 23, " I " },
    { 36, " J " },
    { 37, " K " },
    { 38, " L " },
    { 50, " M " },
    { 49, " N " },
    { 24, " O " },
    { 25, " P " },
    { 16, " Q " },
    { 19, " R " },
    { 31, " S " },
    { 20, " T " },
    { 22, " U " },
    { 47, " V " },
    { 17, " W " },
    { 45, " X " },
    { 21, " Y " },
    { 44, " Z " },
    { 79, "End" },
    { 80, "Runter" },
    { 81, "Bild \031" },
    { 75, "Links" },
    { 76, "KP 5" },
    { 77, "Rechts" },
    { 71, "Pos 1" },
    { 72, "Hoch" },
    { 73, "Bild \030" },
    { 82, "Einfg" },
    { 83, "Entf" },
    { 57, "Leer" },
    { 28, "Enter" },
    { 42, "L Shift" },
    { 54, "R Shift" },
    { 29, "Strg" },
    { 56, "Alt" },
    { 58, " \030 " },
    { 15, "Tab" },
};

/* 0x571da. PORT: in the original the last two stand the other way round (x 227 and 53; Enter and right Shift). The
   picture has "schiessen" on the left and "springen" on the right, so whoever chose a key for the one got it for the
   other. Now a key does what stands above it. */
struct key_place key_places[6] = {
    { 42, 325, 105, 15, "LINKS", 0 },
    { 248, 325, 105, 15, "RECHTS", 0 },
    { 143, 270, 105, 15, "VORW\216RTS", 0 },
    { 143, 384, 105, 15, "ZUR\232CK", 0 },
    { 53, 212, 105, 15, "SCHIE\341EN", 0 },
    { 227, 212, 105, 15, "SPRINGEN", 0 },
};

/* 0x5726a */
struct area joy_places[2] = {
    { 53, 212, 80, 20 },
    { 227, 212, 80, 20 },
};

/* 0x5728c */
short opties_keys[11] = { 24, 30, 23, 4, 5, 6, 7, 8, 9, 20, 37 };

/* 0x572a2 */
struct button opties_buttons[] = {
    { 24, 4, 24, 0, 458, 342, 0, 0, NULL },
    { 25, 4, 30, 0, 458, 408, 0, 0, NULL },
    { 11, 4, 23, 0, 564, 5, 0, 0, NULL },
    { 27, 4, 4, 0, 76, 178, 0, 0, NULL },
    { 27, 4, 5, 2, 129, 178, 0, 0, NULL },
    { 27, 4, 6, 4, 182, 178, 0, 0, NULL },
    { 27, 4, 7, 6, 235, 178, 0, 0, NULL },
    { 27, 4, 8, 8, 288, 178, 0, 0, NULL },
    { 27, 4, 9, 10, 341, 178, 0, 0, NULL },
    { 26, 4, 20, 0, 69, 252, 0, 0, NULL },
    { 1, 5, 4, 0, 76, 212, 110, 246, NULL },
    { 1, 5, 5, 0, 129, 212, 163, 246, NULL },
    { 1, 5, 6, 0, 182, 212, 216, 246, NULL },
    { 1, 5, 7, 0, 235, 212, 269, 246, NULL },
    { 1, 5, 8, 0, 288, 212, 322, 246, NULL },
    { 1, 5, 9, 0, 341, 212, 375, 246, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x57418 */
struct help opties_help[] = {
    { 27, 1, 76, 178, 17, 0, 0 },
    { 26, 0, 69, 252, 16, 0, 0 },
    { 24, 0, 458, 342, 14, 0, 0 },
    { 25, 0, 458, 408, 15, 0, 0 },
    { -1, -1, -1, -1, -1, 0, 0 },
};

/* the lists that req_rn.c, req_rq.c and req_rw.c copy to their stack: 0x15276, 0x152b8, 0x152f4, 0x1533a */

/* 0x15276 */
struct button naam_buttons[] = {
    { 39, 4, 24, 0, 147, 308, 0, 0, NULL },
    { 40, 4, 30, 0, 327, 308, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x152f4 */
struct button vraag_buttons[] = {
    { 37, 4, 36, 0, 172, 295, 0, 0, NULL },
    { 38, 4, 49, 0, 352, 295, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};

/* 0x1533a */
struct button melding_buttons[] = {
    { 39, 4, 24, 0, 263, 295, 0, 0, NULL },
    { 0, 0, 0, 0, 0, 0, 0, 0, NULL },
};
