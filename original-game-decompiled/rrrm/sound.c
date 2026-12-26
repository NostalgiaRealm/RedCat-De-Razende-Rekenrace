/* sound.c: 0x112fc-0x1153b: speech and effects over sndman.c, and the closing film. */
#include "rrrm.h"

static char *error_texts[3] = { "unknown error found", "not enough memory", "could not open file" };    /* 0x55e7c */
int show_intro[4];                      /* 0x63fec */

/* 0x112fc */
void install_sound(int argc, char **argv)
{
    max_tracks = 4;
    install_sound_manager(argc, argv);
    set_mixer_frequency(get_frequency_file("OUTTRO.WAV"));
    flush_snd_buffs();
}

/* 0x1131f */
int poll(void)
{
    handle_mouse();
    return 1;
}

/* 0x1132a */
void stop_speech(void)
{
    stop_track_fx(0);
}

/* 0x11331 */
void wait_speech(void)
{
    while (!check_track(0))
        handle_mouse();
}

/* 0x11343: the same, but Space, Esc and Enter end it; says whether one did */
int wait_speech_or_key(void)
{
    while (!check_track(0) && !KEYISPRESSED(0x39) && !KEYISPRESSED(1) && !KEYISPRESSED(0x1c)) {
        pc_may_skip();
        handle_mouse();
    }
    if (!KEYISPRESSED(0x39) && !KEYISPRESSED(1) && !KEYISPRESSED(0x1c))
        return 0;
    stop_speech();
    while (KEYISPRESSED(0x39) || KEYISPRESSED(1) || KEYISPRESSED(0x1c))
        poll();
    return 1;
}

/* 0x113c9 */
void play(int sample)
{
    if (sample < 0 || sample > 72)
        fatal_exit("%s(%d) : illegal sound fx %d", "sound.c", 115, sample);
    if (options.sound != 2) {
        stop_speech();
        play_track(0, sample, 64);
    }
}

/* 0x11408 */
char *error_text(int e)
{
    if (e == 1000)
        return error_texts[2];
    if (e == 2000)
        return error_texts[1];
    return error_texts[0];
}

/* 0x1142a */
void disk_full(void)
{
    fatal_exit("%s(%d) : niet genoeg disk ruimte beschikbaar!", "globdata.c", 72);
}

/* 0x1143f: OUTTRO.SMK, and its last picture until the music ends */
void outro(void)
{
    int mouse = mouse_on;
    int start;

    if (mouse)
        SET_MOUSE_OFF();
    play(0);
    if (get_buffer_play_smack_xy(xvga_screen, 0, 0, scr_x_size, scr_y_size, "OUTTRO.SMK", 2) == 0) {
        start = clock();
        EMPTY_KEY_BUFFER();
        while (!((unsigned)(clock() - start) > 99 && check_track(0)) && !KEYISPRESSED(0x1c) && !KEYISPRESSED(0x39)
                && !KEYISPRESSED(1)) {
            pc_may_skip();
            poll();
        }
        while (KEYISPRESSED(0x1c) || KEYISPRESSED(0x39) || KEYISPRESSED(1))
            poll();
    }
    if (mouse)
        SET_MOUSE_ON();
    DO_USER_EXIT(255);
}

/* 0x11512, 0x11528 */
void intro_seen(void)
{
    memset(show_intro, 0, sizeof show_intro);
}

void intro_wanted(void)
{
    int i;

    for (i = 0; i < 4; i++)
        show_intro[i] = 1;
}
