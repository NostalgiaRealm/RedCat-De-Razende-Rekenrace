// The screens of both editions and the way to each: the same steps for the original in DOSBox and for the port.
// A run: edition, the program with its switches, the save of tools/make-save.py, and steps:
//   load           waits until the picture has come and stands still     key:NAME   type:TEXT
//   move:X:Y  click:X:Y  in the game's 640 x 480                         wait:MS  wait:ORIGINAL:PORT
//   skip           ends the speech (Esc)                                 shot:ID    a picture that stands still
// seeds: what the port tries as the random seed, until its pictures are the original's (or, with near, all but for so many pixels)
//   finish:0 2     racers cross the finish line, in this order
//   change         waits until the race's dashboard is gone from the screen
//   save:ID[:FILE] what the program has written by now, as docs/evidence/{original,port}/behavior/ID.json
//   now:ID         a picture at once, of something that moves: the port then looks for the same moment in the next seconds
const enter = 'key:Enter';
const ESC = 'key:Escape';
export const RUNS = [
  { name: 'nl-first', edition: 'nl', program: ['rrrmenu', '/1'], save: 'new', steps: ['load', 'shot:nl-name', 'type:Pip', 'shot:nl-name-typed', enter, 'load', ESC, 'load', 'shot:nl-menu-new',
    'key:b', 'load', 'shot:nl-controls', enter, 'load', 'key:g', 'shot:nl-menu-sound-1', 'key:g', 'shot:nl-menu-sound-2', 'key:g', 'shot:nl-menu-sound-3',
    'key:3', 'shot:nl-menu-groep-3', 'key:8', 'shot:nl-menu-groep-8', 'key:p', 'load', 'shot:nl-report-empty', 'key:t', 'load',
    'key:r', 'shot:nl-menu-world-2', 'key:r', 'shot:nl-menu-world-3', 'key:r', 'shot:nl-menu-world-4', 'key:r', 'shot:nl-menu-world-5', 'key:r', 'shot:nl-menu-world-6'] },
  { name: 'nl-longest', edition: 'nl', program: ['rrrmenu', '/1'], save: 'new', steps: ['load', 'type:wwwwwwwwwwwwwwwwwwwwwwwwwwww', 'shot:nl-name-longest', enter, 'load', ESC, 'load', 'key:p', 'load', 'shot:nl-report-longest-new'] },
  { name: 'nl-full', edition: 'nl', program: ['rrrmenu', '/1'], save: 'full', steps: ['load', 'shot:nl-name-list', enter, 'load', ESC, 'load', 'shot:nl-menu-last-world', 'key:p', 'load', 'shot:nl-report-full', 'key:t', 'load',
    'key:e', 'load', 'shot:nl-highscores-full'] },
  { name: 'nl-played', edition: 'nl', program: ['rrrmenu'], save: 'played', steps: ['load', 'shot:nl-menu', 'key:p', 'load', 'shot:nl-report', 'key:t', 'load', 'key:e', 'load', 'shot:nl-highscores'] },
  ...['nl', 'de'].flatMap((edition) => [1, 2, 3, 4].flatMap((m) => [
    { name: `${edition}-exercise-${m}`, edition, program: ['reken', `M${m}`, 'G6'], save: 'played', seeds: [30, 31, 32, 33], steps: ['load', ESC, 'load', `shot:${edition}-exercise-${m}`] },
    ...(m === 4 ? [{ name: `${edition}-exercise-4-groep-4`, edition, program: ['reken', 'M4', 'G4'], save: 'played', seeds: [30, 31, 32, 33], steps: ['load', ESC, 'load', `shot:${edition}-exercise-4-groep-4`] }] : []),
    ...(m === 2 || m === 3 ? [{ name: `${edition}-exercise-${m}-groep-3`, edition, program: ['reken', `M${m}`, 'G3'], save: 'played', seeds: [30, 31, 32, 33], steps: ['load', ESC, 'load', `shot:${edition}-exercise-${m}-groep-3`] }] : []),
  ])),
  { name: 'nl-race', edition: 'nl', program: ['rrr'], save: 'race:0:0:6', steps: ['load', 'now:nl-race-loading', 'wait:2500', 'now:nl-race-lights'] },
  { name: 'nl-race-6', edition: 'nl', program: ['rrr'], save: 'race:5:4:6', steps: ['load', 'wait:2500', 'now:nl-race-last-lights'] },
  { name: 'de-race', edition: 'de', program: ['rrr'], save: 'race:0:0:6', steps: ['load', 'now:de-race-loading', 'wait:2500', 'now:de-race-lights'] },
  { name: 'de-race-6', edition: 'de', program: ['rrr'], save: 'race:5:4:6', steps: ['load', 'wait:2500', 'now:de-race-last-lights'] },
  // In the German menu Esc ends the program, also in the list of players; its speech needs no key.
  { name: 'de-first', edition: 'de', program: ['rrrm'], save: 'new', steps: ['load', 'shot:de-players-empty', 'key:i', 'load', 'now:de-players-help', ESC, 'load', enter, 'load', 'shot:de-name', 'type:Pip', 'shot:de-name-typed', enter, 'load', 'shot:de-menu-new',
    'key:i', 'wait:300', 'now:de-menu-help', ESC, 'load',
    'key:b', 'load', 'shot:de-controls', 'key:e', 'load', 'shot:de-controls-press-key', ESC, 'load', 'key:o', 'load'] },
  { name: 'de-options', edition: 'de', program: ['rrrm'], save: 'points', seeds: [3], steps: ['load', enter, 'load', 'key:o', 'load', 'shot:de-options', 'key:t', 'shot:de-options-sound-2', 'key:t', 'shot:de-options-sound-3', 'key:t', 'key:3', 'shot:de-options-klasse-3', 'key:8', 'shot:de-options-klasse-8', 'key:o', 'load',
    'key:n', 'load', 'shot:de-question-new-game', 'key:j', 'load', 'shot:de-highscores-new'] },
  { name: 'de-full', edition: 'de', program: ['rrrm'], save: 'full', seeds: [3], steps: ['load', 'shot:de-players-full', 'key:End', 'shot:de-players-full-end', 'key:l', 'load', 'shot:de-question-delete', 'key:n', 'load', 'key:Home', enter, 'load', 'shot:de-menu-last-world', 'key:p', 'load', 'shot:de-highscores-full'] },
  { name: 'de-played', edition: 'de', program: ['rrrm'], save: 'played', steps: ['load', 'shot:de-players', enter, 'load', 'shot:de-menu', 'key:u', 'load', 'shot:de-question-change-player', 'key:j', 'load', 'shot:de-change-player'] },
  // A joystick there: the menu wants to calibrate it. DOSBox has none to move, so it ends with Esc.
  { name: 'nl-joystick', edition: 'nl', program: ['rrrmenu', '/1'], save: 'played', joystick: true, steps: ['load', enter, 'load', ESC, 'load', 'key:b', 'wait:2500', 'load', 'shot:nl-joystick', ESC, 'load', 'shot:nl-joystick-cancelled'] },
  { name: 'nl-keys', edition: 'nl', program: ['rrrmenu'], save: 'played', steps: ['load', 'key:b', 'load', 'key:a', 'key:d', 'key:w', 'key:x', 'key:q', 'key:z', 'load', 'shot:nl-controls-set', enter, 'load', 'key:b', 'load', 'key:a', ESC, 'load', 'shot:nl-controls-cancelled'] },
  { name: 'de-keys', edition: 'de', program: ['rrrm'], save: 'played', steps: ['load', enter, 'load', 'key:b', 'load', 'key:e', 'load', 'key:a', 'load', 'key:a', 'load', 'shot:de-controls-key-used'] },
  { name: 'nl-intro', edition: 'nl', program: ['intro'], save: 'new', steps: ['wait:12000:200', 'now:nl-intro-1', 'wait:6000:200', 'now:nl-intro-2'] },
  { name: 'de-intro', edition: 'de', program: ['intro'], save: 'new', steps: ['wait:12000:200', 'now:de-intro-1', 'wait:6000:200', 'now:de-intro-2'] },
  { name: 'nl-closing', edition: 'nl', program: ['rrrmenu'], save: 'last', steps: ['load', 'key:e', 'load', enter, 'wait:600:50', 'now:nl-closing-1', 'wait:300:50', 'now:nl-closing-2'] },
  { name: 'de-closing', edition: 'de', program: ['rrrm'], save: 'last', steps: ['load', enter, 'load', 'key:e', 'wait:3000:100', 'now:de-closing-1', 'wait:3000:100', 'now:de-closing-2'] },
  ...['nl', 'de'].flatMap((edition) => [
    ...[['rbs', '0 1'], ['rsb', '0 2'], ['brs', '1 0'], ['bsr', '1 2 0'], ['srb', '2 0'], ['sbr', '2 1 0']].slice(0, edition === 'nl' ? 6 : 2).map(([id, order]) => (
      { name: `${edition}-podium-${id}`, edition, program: ['rrr'], save: 'race:0:0:6', steps: ['load', `finish:${order}`, 'change', `shot:${edition}-podium-${id}`] })),
    ...[['redcat', '0:0:0'], ['brutus', '1:9:0'], ['max', '2:0:9']].map(([id, points]) => (
      { name: `${edition}-winner-${id}`, edition, program: ['rrr'], save: `race:5:4:6:${points}`, steps: ['load', 'finish:0 1', 'change', 'wait:3000:100', `now:${edition}-winner-${id}`] })),
    ...[1, 2, 3, 4].flatMap((m) => [
      { name: `${edition}-help-${m}`, edition, program: ['reken', `M${m}`, 'G6'], save: 'played', seeds: [30, 31, 32, 33], steps: ['load', ESC, 'load', edition === 'nl' ? 'key:h' : 'key:i', 'wait:5000:300', `now:${edition}-help-${m}`] },
...(m === 1 || m === 4 ? [{ name: `${edition}-wrong-${m}`, edition, program: ['reken', `M${m}`, 'G6'], save: 'played', seeds: [30, 31, 32, 33, 34, 35, 36, 29], steps: ['load', ESC, 'load', 'key:1', enter, 'wait:1500', `now:${edition}-wrong-${m}`] }] : []),
    ]),
  ]),
  // what the original writes for a new player, and for one who changed everything; the port must write the same
  { name: 'nl-new-save', edition: 'nl', program: ['rrrmenu', '/1'], save: 'new', steps: ['load', 'type:Pip', enter, 'load', ESC, 'load', 'key:e', 'load', enter, 'wait:9000:6000', 'save:nl-new-player'] },
  { name: 'nl-start-save', edition: 'nl', program: ['rrrmenu', '/1'], save: 'new', steps: ['load', 'type:Pip', enter, 'load', ESC, 'load', 'key:4', 'key:g', 'load', 'key:s', 'wait:6000:1500', 'save:nl-new-player-starts'] },
  { name: 'de-new-save', edition: 'de', program: ['rrrm'], save: 'new', steps: ['load', enter, 'load', 'type:Pip', enter, 'load', 'key:e', 'wait:12000:9000', 'save:de-new-player'] },
  { name: 'de-start-save', edition: 'de', program: ['rrrm'], save: 'new', steps: ['load', enter, 'load', 'type:Pip', enter, 'load', 'key:s', 'wait:6000:1500', 'save:de-new-player-starts'] },
  // Stop in an exercise: nothing is given
  ...['nl', 'de'].map((edition) => ({ name: `${edition}-stop-save`, edition, program: ['reken', 'M1', 'G6'], save: 'race:0:0:6', steps: ['load', ESC, 'load', edition === 'nl' ? 'key:s' : 'key:h', 'wait:4000:2500', `save:${edition}-exercise-stopped:RRRIO.INF`] })),
  // one right answer, Help and back, and Stop: what it gives is given once
  ...[['nl', '20', 'h', 's'], ['de', '40', 'i', 'h']].map(([edition, answer, help, stop]) => ({ name: `${edition}-once-save`, edition, program: ['reken', 'M1', 'G6'], save: 'race:0:0:6', near: 600, seeds: [30, 31, 32, 33],
    steps: ['load', ESC, 'load', `shot:${edition}-given-before`, `type:${answer}`, enter, 'wait:2500', ESC, 'load', `now:${edition}-given-after`, `key:${help}`, 'wait:3000', ESC, 'load', `key:${stop}`, 'wait:4000:2500', `save:${edition}-given-once:RRRIO.INF`] })),
];
