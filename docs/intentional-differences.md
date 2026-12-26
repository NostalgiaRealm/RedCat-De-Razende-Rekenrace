# Different on purpose

| what | original | port | why |
|---|---|---|---|
| Speed of a race | one step per picture, as fast as the PC could: 29.4 a second at 40,000 DOSBox cycles, 105 at 120,000 (measured by the decompilation) | always 30 steps a second | A race has to be playable on every screen. 30 is near what the decompilation measured at the lower setting and what its own port uses. **It was not measured on a PC of 1996** |
| Pictures of a race | 30 or so a second | as many as the screen shows; objects and track are drawn between two steps | smoother, with the same steps and the same result |
| Clock of menus and exercises | 18.2 a second | the same | - |
| Starting | choose files, sound card, CD | a language screen; the sound card is always there | nothing to install |
| Saves | files in C:\DAVILEX | in the browser or the program's own folder, per edition | - |
| Choices of a player | written when the menu ends | written at once | closing a page is not the same as choosing Einde |
| Sums | started from the seconds of the clock, so 60 series at most | started from the time in thousandths | no repeats |
| Pointer in the Dutch name question | hidden and dead until the question is over | visible and works | touch and controller need it |
| Films of 320 x 200 | fill a 4:3 screen | the same, whatever the window | - |
| Missing P0.PCX, screenshots | - | left out | [hidden content](hidden-content.md) |
| Einde, Ende | back to DOS | the language screen | there is no DOS |

New: settings, skip button, pause, FPS counter, mute, controller, touch, letters on the screen, any window size.

Mistakes that were corrected are in [functional-parity.md](functional-parity.md#mistakes-of-the-original-that-were-corrected).
