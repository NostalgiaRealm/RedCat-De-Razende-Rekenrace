/* optie.c: 0x139c0-0x13ae9: class and sound. OPTIE.RRR holds the current player's, O#.SVE every player's. */
#include "rrrm.h"

struct options options;                 /* 0x641e8 */

/* 0x139c0 */
int load_options(char *name)
{
    if (check_file(name, "OPTI", 1))
        fatal_exit("%s(%d): %s while loading %s\n", "optie.c", 39, error_text(error), name);
    return load_data(&options, name, "OPTI", 1, sizeof options);
}

/* 0x13a1e */
int save_options(char *name)
{
    return save_data("OPTI", 1, &options, sizeof options, name);
}

/* 0x13a68 */
void init_options(void)
{
    if (!file_exists("OPTIE.RRR")) {
        options.unused04 = 1;
        options.groep = 0;
        options.sound = 0;
        error = save_options("OPTIE.RRR");
        if (error)
            fatal_exit("%s(%d): %s while writing %s", "optie.c", 67, error_text(error), "OPTIE.RRR");
    } else {
        error = load_options("OPTIE.RRR");
        if (error)
            fatal_exit("%s(%d): %s while reading %s", "optie.c", 71, error_text(error), "OPTIE.RRR");
    }
}
