/* The start of one original program. CMakeLists.txt names it: ORIGINAL_NAME, ORIGINAL_MAIN, ORIGINAL_RETURNS and
   ORIGINAL_FPS. Every program is a module of its own that starts with clean memory, as under MOTOR.EXE.
     [--seed N] [--fps N] [the program's own options] */
#include <stdlib.h>
#include <string.h>

#include "pc.h"

ORIGINAL_RETURNS ORIGINAL_MAIN(int argc, char **argv);
void dos_exit(int code);

int main(int argc, char **argv)
{
    struct pc_options o = { -1, ORIGINAL_FPS };
    char *args[32] = { ORIGINAL_NAME, "/DAVILEX" };
    int i, n = 2;

    for (i = 1; i < argc; i++)
        if (i + 1 < argc && strcmp(argv[i], "--seed") == 0)
            o.seed = atoi(argv[++i]);
        else if (i + 1 < argc && strcmp(argv[i], "--fps") == 0)
            o.race_fps = atof(argv[++i]);
        else if (n < 31)
            args[n++] = argv[i];
    pc_files_init();
    pc_init(&o);
    ORIGINAL_MAIN(n, args);
    dos_exit(255);
    return 0;
}
