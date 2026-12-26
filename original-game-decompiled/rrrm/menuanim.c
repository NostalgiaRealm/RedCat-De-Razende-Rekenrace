/* menuanim.c: 0x12923-0x13803: which pictures of rrrm.img are in memory. The program has nine copies of use_anims, one
   for every list, and as many that nothing calls (docs/hidden-content.md). */
#include "rrrm.h"

static int  anims_ready;                /* 0x56470 */
static char ind_path[200], img_path[200];       /* 0x64004, 0x640cc */

/* 0x12923 */
int init_menu_anims(void)
{
    if (init_animations(anims))
        fatal_exit("not enough memory for animations");
    if (init_mem_images(file_path(img_path, "rrrm.img"), 0))
        fatal_exit("not enough memory for animation data", max_mem_image_ptr);
    RESET_ANIM_BASE();
    anims_ready = 1;
    return 0;
}

/* 0x12987, 0x12b23, 0x12cbf, 0x12e5b, 0x12ff7, 0x13193, 0x1332f, 0x134cb, 0x13667 */
int use_anims(int *list)
{
    if (!anims_ready)
        fatal_exit(" %s(%d) : please call init_anims () first", "menuanim.c", 409);
    disable_mem_images(anim_base);
    RESET_ANIM_BASE();
    ADD_ARRAY_TO_ANIM_BASE(anims, list);
    file_path(ind_path, "rrrm.ind");
    if (use_mem_images(file_path(img_path, "rrrm.img"), ind_path, anim_base)) {
        disable_mem_images(anim_base);
        return 2000;
    }
    return 0;
}
