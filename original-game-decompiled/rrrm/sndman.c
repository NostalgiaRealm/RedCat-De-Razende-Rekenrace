/* sndman.c: 0x10cad-0x112fc: the sound card. As in the Dutch menu, with 73 sounds and up to four tracks. */
#include "rrrm.h"

static short sb_addresses[8] = { 0x210, 0x220, 0x230, 0x240, 0x250, 0x260, 0x270, 0x280 };         /* 0x55dd6 */
static char *env_add_strs[8] = { "A210", "A220", "A230", "A240", "A250", "A260", "A270", "A280" };
static short irq_nrs[5] = { 2, 3, 5, 7, 10 };
static char *env_irq_strs[5] = { "I2", "I3", "I5", "I7", "I10" };
static short dma_channels[3] = { 0, 1, 3 };
static char *env_dma_strs[3] = { "D0", "D1", "D3" };
static short rwm_sbp = -1, rwm_irq = -1, rwm_dma = -1;
static char *dma_channel_strs[3] = { "/DMA:0", "/DMA:1", "/DMA:3" };
static char *sb_address_strs[8] = { "/SBP:210", "/SBP:220", "/SBP:230", "/SBP:240", "/SBP:250",
                                    "/SBP:260", "/SBP:270", "/SBP:280" };
static char *irq_strs[5] = { "/IRQ:2", "/IRQ:3", "/IRQ:5", "/IRQ:7", "/IRQ:10" };
static short rwm_geluid, rwm_volume1, rwm_volume2, rwm_volume_setp;
int   sound_install_ok;          /* 0x55dd2 */
static int   last_choice_track[4];      /* 0x63df0: the program only sets the first two to -1 */
static int   snd_fx[73];                /* 0x63ec0 */

static int find_env(char **strs, int n)
{
    char *env = getenv("BLASTER");
    int i;

    if (env)
        for (i = 0; i < n; i++)
            if (strstr(env, strs[i]))
                return i;
    return -1;
}

/* 0x10df6: SB.INS, which the installer writes */
static int load_sb_data(char *name)
{
    FILE *f = fopen(name, "rb");

    if (f == NULL)
        return 1000;
    fread(&rwm_geluid, 2, 1, f);
    fread(&rwm_sbp, 2, 1, f);
    fread(&rwm_irq, 2, 1, f);
    fread(&rwm_dma, 2, 1, f);
    fread(&rwm_volume1, 2, 1, f);
    fread(&rwm_volume2, 2, 1, f);
    fread(&rwm_volume_setp, 2, 1, f);
    fclose(f);
    return 0;
}

/* 0x10f82: is the track free? */
int check_track(int track)
{
    if (!sound_ok())
        return 1;
    if (track < 0 || track > 3)
        fatal_exit("%s(%d): track out of bounds %d (0..4)\n", "sndman.c", 159, track);
    if (last_choice_track[track] != -1 && track_busyp(track)) {
        debugmsg("* check_track() : BUSY\n");
        return 0;
    }
    debugmsg("* check_track() : ALL FAILED\n");
    return 1;
}

/* 0x10ff0 */
int play_track(int track, int sample, int vol)
{
    if (!sound_ok())
        return 0;
    if (track < 0 || track > 3)
        fatal_exit("%s(%d): track out of bounds %d (0..4)\n", "sndman.c", 179, track);
    if (sample < 0 || sample > 72)
        fatal_exit("%s(%d): sample index out of bounds %d (0..%d)\n", "sndman.c", 182, sample, 72);
    if (last_choice_track[track] != -1 && !check_track(track))
        return 0;
    last_choice_track[track] = sample;
    play_sound_fx(track, sample, (unsigned char)vol);
    debugmsg("PLAYING SOUND ( %d, %d, %d )\n", track, sample, vol);
    return 1;
}

/* 0x11093 */
int install_sound_manager(int argc, char **argv)
{
    int irq, dma, port, i, err;

    for (i = 0; i < 2; i++)
        last_choice_track[i] = -1;
    if (check_arg_strs("/NOSOUND", argc, argv))
        return 0;
    load_sb_data("sb.ins");
    if (rwm_sbp == -1 && (rwm_sbp = find_env(env_add_strs, 6)) == -1)
        return 0;
    if (rwm_irq == -1 && (rwm_irq = find_env(env_irq_strs, 5)) == -1)
        return 0;
    if (rwm_dma == -1 && (rwm_dma = find_env(env_dma_strs, 3)) == -1)
        return 0;
    irq = irq_nrs[rwm_irq];
    dma = dma_channels[rwm_dma];
    port = sb_addresses[rwm_sbp];
    for (i = 0; i < 5; i++)
        if (check_arg_strs(irq_strs[i], argc, argv))
            irq = irq_nrs[i];
    for (i = 0; i < 8; i++)
        if (check_arg_strs(sb_address_strs[i], argc, argv))
            port = sb_addresses[i];
    for (i = 0; i < 3; i++)
        if (check_arg_strs(dma_channel_strs[i], argc, argv))
            dma = dma_channels[i];
    debugmsg("Adres:%x, IRQ:%d, DMA:%d\n", port, irq, dma);
    err = set_dsp_vars(port, irq, dma);
    if (err)
        fatal_exit("error setting soundblaster dsp variables {error=%d}", err);
    set_play_mode(check_arg_strs("/STEREO", argc, argv) != 0);
    set_mixer_frequency(22050);
    max_tracks = 1;
    set_snd_interval(15);
    if (fast_snd_init(1, 73, snd_fx, snd_filenames, 72)) {
        fatal_exit("Soundblaster initialisatie fout. Probeer andere instellingen!");
        exit(0);
    }
    debugmsg("init done\n");
    mixer_master_volume(0xcc);
    mixer_midi_volume(0);
    mixer_cd_volume(0);
    mixer_voice_volume(0xff);
    sound_install_ok = 1;
    return 0;
}

/* 0x112f6 */
int sound_ok(void)
{
    return sound_install_ok;
}
