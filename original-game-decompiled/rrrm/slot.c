/* slot.c: 0x1443c-0x14ac2: the ten players, SLOT.RRR, and the three files of each. */
#include "rrrm.h"

struct slot slots[10];                  /* 0x641f4 */
static int slots_loaded;                /* 0x56520 */

/* 0x1443c */
int check_slot(int n, char *file, int line)
{
    if (n < 0 || n > 9)
        fatal_exit("%s(%d) : slot index [ %d ] onbekend\n", file, line, n);
    return n;
}

/* 0x1445c, 0x144ba */
static int load_slots(char *name)
{
    if (check_file(name, "SLOT", 1))
        fatal_exit("%s(%d): %s while loading %s\n", "slot.c", 63, error_text(error), name);
    return load_data(slots, name, "SLOT", 1, sizeof slots);
}

/* 0x14504 */
void init_slots(void)
{
    int i;

    if (!file_exists("SLOT.RRR")) {
        for (i = 0; i < 10; i++) {
            slots[i].used = 0;
            slots[i].world = 0;
            slots[i].groep = 0;
            slots[i].last_played = 0;
        }
        error = save_data("SLOT", 1, slots, sizeof slots, "SLOT.RRR");
        if (error)
            fatal_exit("%s(%d): %s while writing %s", "slot.c", 96, error_text(error), "SLOT.RRR");
    }
    error = load_slots("SLOT.RRR");
    if (error)
        fatal_exit("%s(%d): %s while reading %s", "slot.c", 100, error_text(error), "SLOT.RRR");
    slots_loaded = 1;
}

/* 0x14621 */
void save_slots(void)
{
    error = save_data("SLOT", 1, slots, sizeof slots, "SLOT.RRR");
    if (error)
        fatal_exit("%s(%d): %s while writing %s", "slot.c", 113, error_text(error), "SLOT.RRR");
    slots_loaded = 0;
}

/* 0x1465e */
void load_player(int slot)
{
    struct slot *s = &slots[check_slot(slot, "slot.c", 123)];

    if (load_options(s->opties_file))
        init_options();
    if (load_control(s->control_file))
        init_control();
    if (load_gameinfo(s->info_file))
        default_overdracht();
}

/* 0x14704 */
void save_player(int slot)
{
    struct slot *s = &slots[check_slot(slot, "slot.c", 143)];
    char name[16];
    int i;

    _snprintf(name, 13, "O%d.SVE", slot);
    strncpy(s->opties_file, name, 13);
    _snprintf(name, 13, "C%d.SVE", slot);
    strncpy(s->control_file, name, 13);
    _snprintf(name, 13, "G%d.SVE", slot);
    strncpy(s->info_file, name, 13);
    save_options(s->opties_file);
    save_control(s->control_file);
    save_gameinfo(s->info_file);
    for (i = 0; i < 10; i++)
        slots[i].last_played = 0;
    s->last_played = 1;
    s->used = 1;
}

/* 0x14914 */
void delete_player(int slot)
{
    struct slot *s = &slots[check_slot(slot, "slot.c", 166)];
    int i;

    remove(s->opties_file);
    remove(s->control_file);
    remove(s->info_file);
    s->used = 0;
    if (s->last_played)
        for (i = 1; i < 10; i++)
            if (slots[(slot + i) % 10].used) {
#ifdef PORT
                slots[(slot + i) % 10].last_played = 1;
#else
                slots[i].last_played = 1;       /* the count, not the player that was found */
#endif
                break;
            }
    s->last_played = 0;
}

/* 0x14a84 */
int last_player(void)
{
    int i;

    if (slots_loaded)
        for (i = 0; i < 10; i++)
            if (slots[i].last_played)
                return i;
    return 0;
}
