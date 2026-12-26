/* score.c: 0x14ac2-0x14ec7: the ten best games, SCORE.RRR. */
#include "rrrm.h"

struct score scores[11];                /* 0x64598 */

/* 0x14b8a */
void init_scores(void)
{
    int i;

    if (!file_exists("SCORE.RRR")) {
        for (i = 0; i < 10; i++) {
            strncpy(scores[i].name, "Davilex", 24);
            scores[i].points = 10 - i;
            scores[i].world = 0;
            scores[i].groep = 0;
            scores[i].is_new = 0;
        }
        error = save_data("SCOR", 1, scores, 10 * sizeof *scores, "SCORE.RRR");
        if (error)
            fatal_exit("%s(%d): %s while writing %s", "score.c", 96, error_text(error), "SCORE.RRR");
    }
    if (check_file("SCORE.RRR", "SCOR", 1))     /* 0x14ae2 */
        fatal_exit("%s(%d): %s while loading %s\n", "score.c", 62, error_text(error), "SCORE.RRR");
    error = load_data(scores, "SCORE.RRR", "SCOR", 1, 10 * sizeof *scores);
    if (error)
        fatal_exit("%s(%d): %s while reading %s", "score.c", 100, error_text(error), "SCORE.RRR");
}

/* 0x14cc1 */
void save_scores(void)
{
    int i;

    for (i = 0; i < 10; i++)
        scores[i].is_new = 0;
    error = save_data("SCOR", 1, scores, 10 * sizeof *scores, "SCORE.RRR");
    if (error)
        fatal_exit("%s(%d): %s while writing %s", "score.c", 116, error_text(error), "SCORE.RRR");
}

/* 0x14d2a: the row of the score just added, -1 if it is not among the ten */
int new_score_row(void)
{
    int i;

    for (i = 0; i < 10; i++)
        if (scores[i].is_new)
            return i;
    return -1;
}

/* 0x14d61: more points, a further world, a higher class first */
static int compare_scores(const void *p, const void *q)
{
    const struct score *a = p, *b = q;

    if (a->points != b->points)
        return a->points < b->points ? 1 : -1;
    if (a->world != b->world)
        return a->world < b->world ? 1 : -1;
    if (a->groep != b->groep)
        return a->groep < b->groep ? 1 : -1;
    return strncmp(a->name, b->name, 24);
}

/* 0x14d9a: world counts from 1 here, as the number of worlds finished */
int add_score(char *name, int points, int world, int groep)
{
    int i;

    for (i = 0; i < 10; i++)
        scores[i].is_new = 0;
    scores[10] = scores[0];
    strncpy(scores[0].name, name, 24);
    scores[0].world = world - 1 < 0 ? 0 : world - 1;
    scores[0].groep = groep;
    scores[0].points = points;
    scores[0].is_new = 1;
    qsort(scores, 11, sizeof *scores, compare_scores);
    return new_score_row();
}
