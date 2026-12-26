/* main.c: 0x10010-0x101be, and the command line (0x13803, menuanim.c). */
#include "rrrm.h"

char *err_no_cdrom, *err_wrong_cdrom, *err_fatal, *err_fatal_intro;     /* 0x574b8-0x574c9: in rctools.c and filepath.c, which print them */
extern int debug_file_ok;
extern int smack_flags;

/* 0x10010 */
static void init(int argc, char **argv)
{
    time_t t;

    init_video(argc, argv, arguments[ARG_V].given);
    init_screen();
    init_files();
    init_pictures();
    load_fonts();
    install_sound(argc, argv);
    init_mouse();
    init_control();
    init_options();
    time(&t);
    srand(t);
}

/* 0x1005e */
void banner(void)
{
    int i;

    printf("\332");
    for (i = 0; i < 77; i++)
        printf("\304");
    printf("\267\n");
    printf("\263                      Redcats Rasendes Rechenrennen                          \272\n");
    printf("\263                      (c) 1997 Davilex Software BV                           \272\n");
    printf("\324");
    for (i = 0; i < 77; i++)
        printf("\315");
    printf("\274\n");
}

/* 0x10093 */
void goodbye(void)
{
    banner();
    printf("\n \n Sie k\224nnen das Spiel starten, indem Sie RCRechen eintypen und auf <Enter>\n dr\201cken.");
    printf(" Viel Spass.\n\n");
    exit(255);
}

/* 0x13803 */
void parse_arguments(int argc, char **argv)
{
    int i;

    for (i = 0; i < 17; i++)
        arguments[i].given = check_arg_strs(arguments[i].name, argc, argv) > 0;
}

/* 0x100bc. MOTOR.EXE starts it with /MENU after a race or the sums, else with the list of players first.
   The exit code: 40 a race, 255 the end */
int main(int argc, char **argv)
{
    int welcome;

    err_no_cdrom = cd_errors[0];
    err_wrong_cdrom = cd_errors[1];
    err_fatal = cd_errors[2];
    err_fatal_intro = cd_errors[3];
    debug_file_ok = 0;
    locate_cd_rom(0, "RCS.IMG");
    parse_arguments(argc, argv);
    if (!arguments[ARG_DAVILEX].given)
        goodbye();
    smack_flags = arguments[ARG_NM].given ? 0 : 0x20;
    debug_file_ok = check_arg_strs("/DEBUG", argc, argv) > 0;
    init(argc, argv);
    set_key_wait(1);
    init_slots();
    init_scores();
    if (!arguments[ARG_MENU].given) {
        welcome = start_screen(1);
    } else {
        back_from_game();
        welcome = 0;
    }
    if (arguments[ARG_MENU].given || welcome)
        main_menu(welcome != 0);
    save_scores();
    save_slots();
    free_fonts();
    outro();
    return 0;
}
