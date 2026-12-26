/* gameinfo.c: 0x13ae9-0x1443c: what goes to the race and what comes back, in overdracht (RRRIO.INF).
   G#.SVE holds every player's. */
#include "rrrm.h"

int current_slot;                       /* 0x56500 */
int new_player;                         /* 0x64000 */

/* 0x13ae9 */
int load_gameinfo(char *name)
{
    if (check_file(name, "GINF", 1))
        fatal_exit("%s(%d): %s while loading %s\n", "gameinfo.c", 66, error_text(error), name);
    return load_data(&overdracht, name, "GINF", 1, sizeof overdracht);
}

/* 0x13b47 */
int save_gameinfo(char *name)
{
    return save_data("GINF", 1, &overdracht, sizeof overdracht, name);
}

/* 0x13b91. A race never starts with fewer than 5 boosts and 10 rockets */
void slot_to_overdracht(void)
{
    struct slot *s = &slots[check_slot(current_slot, "gameinfo.c", 93)];

    overdracht.sound = options.sound == 0 ? 3 : options.sound == 1 ? 1 : 0;
    strncpy(overdracht.names[0], s->name, 24);
    overdracht.groep = s->groep + 3;
    overdracht.world = s->world;
    overdracht.stage = s->stage;
    overdracht.points[0] = s->points[0];
    overdracht.points[1] = s->points[1];
    overdracht.points[2] = s->points[2];
    overdracht.boosts = s->boosts < 5 ? 5 : s->boosts;
    overdracht.rockets = s->rockets < 10 ? 10 : s->rockets;
    overdracht.waypoints[0] = overdracht.waypoints[1] = overdracht.waypoints[2] = 0;
    overdracht.joystick = control.device == 1;
    overdracht.joy[0] = control.x1;
    overdracht.joy[1] = control.y1;
    overdracht.joy[4] = control.x2;
    overdracht.joy[5] = control.y2;
    overdracht.joy_boost = control.joy_boost;
    overdracht.joy_rocket = control.joy_rocket;
    overdracht.joy[2] = (control.x1 + control.x2) / 2;
    overdracht.joy[3] = (control.y1 + control.y2) / 2;
    overdracht.keys[0] = control.keys[5];
    overdracht.keys[1] = control.keys[4];
    overdracht.keys[2] = control.keys[0];
    overdracht.keys[3] = control.keys[1];
    overdracht.keys[4] = control.keys[2];
    overdracht.keys[5] = control.keys[3];
    overdracht.damage = 100;
}

/* 0x13eb8: a new game for a player.
   PORT: the original clears the player who was current until now, 1 after the start, and leaves the new one's stage */
void reset_player(int slot)
{
    struct slot *s;

#ifdef PORT
    current_slot = slot;
#endif
    default_overdracht();
    s = &slots[check_slot(current_slot, "gameinfo.c", 128)];
    s->points[0] = s->points[1] = s->points[2] = 0;
    s->stage = 0;
    s->world = 0;
    s->overdracht1c = 2;
    s->groep = options.groep;
    slot_to_overdracht();
    current_slot = slot;
    overdracht.unused08 = slot;
}

/* 0x14028: the same as default_overdracht, called when a player's G#.SVE cannot be read */

/* 0x1402d: MOTOR.EXE started the menu after a race or the sums */
void back_from_game(void)
{
    struct slot *s;

    read_overdracht();
    current_slot = overdracht.unused08;
    if (!overdracht.race_done) {        /* the race was not finished */
        load_player(overdracht.unused08);
        s = &slots[check_slot(current_slot, "gameinfo.c", 195)];
        s->points[0] = overdracht.points[0];
        s->stage = overdracht.stage;
        return;
    }
    s = &slots[check_slot(overdracht.unused08, "gameinfo.c", 165)];
    s->points[0] = overdracht.points[0];
    s->points[1] = overdracht.points[1];
    s->points[2] = overdracht.points[2];
    s->overdracht1c = overdracht.unused1c;
    s->boosts = overdracht.boosts;
    s->rockets = overdracht.rockets;
    overdracht.stage = next_module(overdracht.world, s->groep + 3);
    if (overdracht.stage == -1) {       /* the world is finished */
        overdracht.stage = 0;
        s->stage = 0;
#ifdef PORT
        /* the original counts modulo 6 first, so a game of class 8, which has six worlds, starts over and never ends */
        s->world = overdracht.world + 1;
        overdracht.world = s->world % 6;
#else
        overdracht.world = (overdracht.world + 1) % 6;
        s->world = overdracht.world;
#endif
        if (s->world >= worlds_of_groep[s->groep]) {    /* and so is the game */
            add_score(s->name, s->points[0], s->world, s->groep);
            if (new_score_row() >= 0 && new_score_row() < 10)
                new_score_screen(new_score_row());
            delete_player(current_slot);
            if (start_screen(0) == 0) {
                save_scores();
                save_slots();
                outro();
            }
#ifdef PORT
            return;     /* the original gives the player chosen there the stage and world of the finished game */
#endif
        }
    }
    s = &slots[check_slot(current_slot, "gameinfo.c", 190)];
    s->stage = overdracht.stage;
    s->world = overdracht.world;
}
