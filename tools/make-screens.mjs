#!/usr/bin/env node
// Writes docs/screens.json from the runs of tools/lib/screen-runs.mjs and what is known about each screen:
//   node tools/make-screens.mjs && node tools/screens.mjs check docs/screens.json --out work/screens
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { RUNS } from './lib/screen-runs.mjs';

const root = join(import.meta.dirname, '..');
const NL = 'RRRMENU.EXE, src/rrrmenu/';
const DE = 'RRRM.EXE, original-game-decompiled/rrrm/';
const FILM = 'The same film. The original’s 320 by 200 picture fills a 4:3 screen, as it does here; DOSBox showed it unscaled, with black bars, for this comparison. The film moves, so the moment may be a little off too.';
// [ids, where the original draws it, why the pictures differ]
const KNOWN = [
  [/^nl-name(-list|-typed|-longest)?$/, `${NL}naam.c who_plays, forms.c handle_fm`, 'Deliberate: the port shows the mouse pointer here, as a player without a keyboard needs it. The original gives it its picture only after this question.'],
  [/^nl-(menu|joystick-cancelled|controls-cancelled)/, `${NL}menu.c menu_init, draw_race_panel`],
  [/^nl-(controls|joystick)/, `${NL}menu.c bediening_screen`],
  [/^nl-report/, `${NL}rapport.c rapport_screen`],
  [/^nl-highscores/, `${NL}menu.c einde_film, high_screen`],
  [/^nl-closing/, `${NL}menu.c menu_loop (EINDANI2.SMK)`, FILM],
  [/^..-intro/, 'INTRO.EXE, src/intro/main.c', FILM],
  [/^..-(exercise|wrong|given)-1|^..-given/, 'REKEN.EXE, src/reken/module1.c', 'The pictures were taken while RedCat’s head and the prize turned.'],
  [/^..-(exercise|wrong)-2/, 'REKEN.EXE, src/reken/module2.c'],
  [/^..-(exercise|wrong)-3/, 'REKEN.EXE, src/reken/module3.c'],
  [/^..-(exercise|wrong)-4/, 'REKEN.EXE, src/reken/module4.c'],
  [/^..-help-/, 'REKEN.EXE, src/reken/module1.c to module4.c playmodule1help to playmodule4help'],
  [/^..-race-/, 'RRR.EXE, src/new2io.c, hud.c, main.c start_lights'],
  [/^..-podium-/, 'RRR.EXE, src/init.c podium'],
  [/^..-winner-/, 'RRR.EXE, src/init.c winner_film', FILM],
  [/^de-(players|change)/, `${DE}m_start.c`],
  [/^de-name/, `${DE}m_start.c name_player, req.c`, 'Only the cursor, which blinks.'],
  [/^de-(menu|question-change)/, `${DE}m_main.c`],
  [/^de-controls/, `${DE}m_bedien.c`, 'Deliberate: each key stands under its own name. The original shows the two of shooting and jumping under each other’s name.'],
  [/^de-(options|question-new)/, `${DE}m_optie.c`],
  [/^de-(highscores|question-delete)/, `${DE}score.c, m_start.c`],
  [/^de-closing/, `${DE}outro.c`, FILM],
];
const SAVES = { new: 'no saved files', played: 'one player who has played', points: 'a player with points', full: 'full lists with the longest names', last: 'a finished game' };
const key = (s) => s.replace(/^key:/, '').replace('Escape', 'Esc');
const screens = [];
for (const run of RUNS) {
  const program = `${run.program[0].toUpperCase()}.EXE ${run.program.slice(1).join(' ')}`.trim();
  const save = SAVES[run.save] || `make-save.py ${run.save}`;
  const steps = [];
  for (const step of run.steps) {
    const [op, id] = step.split(':');
    if (op === 'key') steps.push(key(step));
    else if (op === 'type') steps.push(`type ${id.length > 12 ? `${id.length} letters` : id}`);
    else if (op === 'finish') steps.push(`the racers ${id} finish (the finish flags are set in the program’s memory)`);
    else if (op === 'shot' || op === 'now') {
      const [, source, difference] = KNOWN.find(([m]) => m.test(id)) || (() => { throw new Error(`where is ${id} drawn?`); })();
      screens.push({ id, source, how: `Start ${program} with ${save}${run.joystick ? ' and a joystick' : ''}${steps.length ? `; ${steps.join(', ')}` : ''}.`,
        reference: `evidence/original/${id}.png`, port: `evidence/port/${id}.png`, ignore: [], ...(difference ? { difference } : {}) });
    }
  }
}
const ids = (test) => screens.map((s) => s.id).filter((id) => test.test(id));
const act = (id, source, how, difference) => ({ id, source, how, reference: `evidence/original/behavior/${id}.json`, port: `evidence/port/behavior/${id}.json`, ...(difference ? { difference } : {}) });
const MOVED = 'Deliberate: in the original the key chosen for shooting makes RedCat jump and the other way round; here each does what it says. A new player’s own files are filled at once, where the original leaves them empty until the program ends.';

const list = {
  reference: 'The Dutch CD (version of 1996) and the German CD (1997), each program started in DOSBox Staging as MOTOR.EXE starts it, 640 by 480, 26 December 2026 (tools/capture-original.sh)',
  port: 'The port’s own page in Chromium at 640 by 480 with its added buttons hidden with F9, the same saves and the same keys (tools/capture-screens.mjs port)',
  gamma: 1,
  screens,
  replaced: [],
  behavior: [
    act('nl-new-player', `${NL}infio.c load_overdracht, save_overdracht`, 'No saved files; type Pip, leave with Einde. RRRIO.INF is read back.'),
    act('nl-new-player-starts', `${NL}menu.c menu_loop`, 'The same, but choose Groep 4 and one step of Geluid, then Start.'),
    act('nl-exercise-stopped', 'src/reken/logic.c, main.c', 'Open Handig rekenen and press Stop at once.'),
    act('nl-given-once', 'src/reken/logic.c goedantwoord', 'One right answer in Handig rekenen (15 litres more on the screen), Help and back, Stop. Prizes are written at the end of an exercise only, so stopping gives nothing, in both.'),
    act('de-new-player', `${DE}m_start.c create_player, slot.c save_player`, 'No saved files; make the player Pip, leave with Ende. All files are read back.', MOVED),
    act('de-new-player-starts', `${DE}m_main.c main_menu`, 'The same, then Start.', MOVED),
    act('de-exercise-stopped', 'src/reken/logic.c, main.c', 'Open Praktisch Rechnen and press Halt at once.'),
    act('de-given-once', 'src/reken/logic.c goedantwoord', 'As nl-given-once, with Mini-Raketen.'),
    act('sounds', 'the tables of sounds in every program (snd_filenames; rrrm/data.c)', 'tools/list-files.py: the sounds each original program names, and those in the port’s WebAssembly. The code that starts them is the original’s own, compiled.'),
    act('unused-files', 'every named entry of the game’s archives', 'tools/list-files.py: entries that no program names. The port has the same; it ships them inside the archives and offers the sounds in its developer section (docs/hidden-content.md).'),
    act('missing-files', 'names in the programs without a file on the CD', 'tools/list-files.py. The German menu asks for FINISH.WAV, which its CD lacks.', 'P0.PCX is the header for the original’s own screenshot files (Ctrl, left Shift and F10), which the port leaves to the computer or phone.'),
  ],
  cases: {
    'first-start': ['nl-name', 'nl-name-typed', 'nl-menu-new', 'de-players-empty', 'de-name', 'de-menu-new', ...ids(/-intro-/)],
    'every-menu': ids(/^(nl-(menu|controls|report|highscores|name|joystick)|de-(players|menu|controls|options|highscores|question|change|name))/),
    settings: ids(/^(nl-(controls|menu-sound|menu-groep|joystick)|de-(controls|options))/),
    'in-game-menu': { none: 'The race has no pause or menu of its own: Esc or S ends it at once and the menu comes. The exercises have only Stop and Help (…-exercise-…, …-help-…).' },
    quit: { none: 'No program asks before it ends. Einde and Ende show the high scores and the closing film (…-highscores…, …-closing-…).' },
    failure: ids(/-podium-(b|s)|-winner-(brutus|max)|-wrong-/),
    result: ids(/-podium-/),
    'finished-game': ['nl-menu-last-world', 'nl-report-full', 'nl-highscores-full', 'de-menu-last-world', 'de-highscores-full', 'de-highscores-new'],
    reward: ids(/-winner-|-closing-|highscores/),
    'full-list': ['nl-name-list', 'nl-report-full', 'nl-highscores-full', 'de-players-full', 'de-players-full-end', 'de-highscores-full'],
    'longest-text': ['nl-name-longest', 'nl-report-longest-new', 'nl-report-full', 'nl-highscores-full', 'de-players-full', 'de-highscores-full'],
    'control-states': ids(/menu-sound|menu-groep|menu-world|options-|controls-(set|press|key)|joystick/),
    'new-save': ['nl-new-player', 'nl-new-player-starts', 'de-new-player', 'de-new-player-starts'],
    sounds: ['sounds'],
    'given-once': ['nl-given-once', 'de-given-once', 'nl-exercise-stopped', 'de-exercise-stopped'],
    'shop-and-locks': { none: 'Nothing is sold and nothing is locked: the Dutch menu lets a player choose any world at once (nl-menu-world-2 to -6), and prizes come from right answers only.' },
    'old-save': { none: '1.0.0 is the first release of this port.' },
    'unused-files': ['unused-files', 'missing-files'],
  },
};
writeFileSync(join(root, 'docs/screens.json'), `${JSON.stringify(list, null, 2)}\n`);
console.log(`${screens.length} screens`);
