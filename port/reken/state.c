/* What an exercise wants to hear, for the port's own checks (tools/check-play.mjs), which have to give right and wrong
   answers with the keys and the mouse. The game itself does not use this. */
#include "reken.h"

extern int m1antwoord, m2antwoord, m4antwoord, m4getallen[4], nmbgetallen;
extern struct field form[20];
extern int nmbofusedfields;
extern int kaartjesonrow, nmbofm3sommen, kaartfirstxpos, kaartfirstypos, kaartbreedte, kaarthoogte, xspacekaarten, yspacekaarten;
extern struct kaartje { char text[50]; int antwoord, soort; } memory[100];

/* the exercise (1-4), then: 1 the answer, how many fields to fill in and how many digits are in the first; 2 the right box, 0-2; 3 the number of cards and of each kind (-1 gone), answer
   and the middle of it; 4 the number wanted, how many there are and the numbers */
__attribute__((used)) int *pc_exercise_state(void)
{
    static int out[2 + 100 * 4];
    int i, *p = out;

    *p++ = currentmodule;
    if (currentmodule == 1) {
        *p++ = m1antwoord;
        *p++ = nmbofusedfields;
        *p++ = strlen(form[0].text);
    } else if (currentmodule == 2)
        *p++ = m2antwoord;
    else if (currentmodule == 3) {
        *p++ = nmbofm3sommen;
        for (i = 0; i < nmbofm3sommen && kaartjesonrow; i++) {
            *p++ = memory[i].soort;
            *p++ = memory[i].antwoord;
            *p++ = kaartfirstxpos + i % kaartjesonrow * (kaartbreedte + xspacekaarten) + kaartbreedte / 2;
            *p++ = kaartfirstypos + i / kaartjesonrow * (kaarthoogte + yspacekaarten) + kaarthoogte / 2;
        }
    } else {
        *p++ = m4antwoord;
        *p++ = nmbgetallen;
        for (i = 0; i < 4; i++)
            *p++ = m4getallen[i];
    }
    return out;
}
