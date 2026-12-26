// "Developer tools and unreleased content" in the settings: any race, any exercise, looking at another racer, and the
// sounds of the race that no program plays. What the races and exercises write from here on stays out of the browser's
// store, until the page starts again (docs/hidden-content.md).
import { INF } from '../engine/engine.js';
import { t } from '../strings.js';

/** The races of the six worlds: track_maps in map.c goes on where the world before ends. */
// The original's table (stage_table, 0x57b8c in RRR.EXE): the stages of each world that have a race.
export const RACES = [[0, 1, 3], [0, 2, 3], [0, 1, 2, 3], [0, 1, 3, 4], [0, 2, 3, 4], [0, 1, 2, 3, 4]];
const WORLDS = {
  nl: ['De Welkomstrace', 'De Rotsvlakte', 'De Snelweg', 'De Puzzelkloof', 'De Cactusvallei', 'De Laatste Kans'],
  de: ['Das Willkommensrennen', 'Die Felsenebene', 'Die Autobahn', 'Die Rätselschlucht', 'Das Kakteental', 'Die Letzte Chance'],
};
const EXERCISES = {
  nl: ['Handig rekenen', 'Wat is waar?', 'Memory', 'Grote getallenspel'],
  de: ['Praktisch Rechnen', 'Was ist wahr?', 'Memory', 'Großes Zahlenspiel'],
};
/** On the disc in SNDRCS.IMG, but nothing in RRR.EXE asks for them. */
export const UNUSED = ['shot.wav', 'to_m.wav', 'rengine.wav', 'crash1.wav', 'crash2.wav', 'big_expl.wav', 'KICK.WAV', 'BOING.WAV', 'putbom.wav', 'YIPPEE.WAV', 'TROPICAL.WAV'];

/** RRRIO.INF for one race: what the player has, or else what a new one gets. */
export function setup(saves, { world, stage, groep }) {
  const old = saves.get(INF.name);
  const data = new Uint8Array(INF.size);
  const v = new DataView(data.buffer);
  if (old?.length === INF.size) data.set(old);
  else {
    [3, 100, 0, 5, 0, 10, 0, 0, 75, 0, 6, 0, 3, 0, -1, -1, -1, -1, -1, -1, 0x1c, 0x36, 0x4b, 0x4d, 0x48, 0x50].forEach((n, i) => v.setInt32(i * 4, n, true));
    [0, 0, 2, 4, 0, 0, 0, 0, 0, 0, -1, -1].forEach((n, i) => v.setInt32(0x1f8 + i * 4, n, true));
  }
  v.setInt32(4, 100, true);                             // no damage, and enough for a race
  v.setInt32(12, Math.max(5, v.getInt32(12, true)), true);
  v.setInt32(20, Math.max(10, v.getInt32(20, true)), true);
  v.setInt32(32, Math.max(75, v.getInt32(32, true)), true);
  v.setInt32(36, stage, true);
  v.setInt32(40, groep, true);
  v.setInt32(44, world, true);
  return data;
}

export function build(box, app) {
  const { engine } = app;
  const ed = app.edition.id;
  const options = (list, chosen = 0) => list.map(([value, text], i) => `<option value="${value}"${i === chosen ? ' selected' : ''}>${text}</option>`).join('');
  const races = RACES.flatMap((stages, world) => stages.map((stage, i) => [`${world}:${stage}`, `${WORLDS[ed][world]}, ${i + 1}`]));
  box.innerHTML = `<p class="note">${t('developerNote')}</p>
    <label><span>${t('groep')}</span><select data-dev="groep">${options([3, 4, 5, 6, 7, 8].map((n) => [n, n]), 3)}</select></label>
    <div class="row"><label><span>${t('race')}</span><select data-dev="race">${options(races)}</select></label>
    <button type="button" data-go="race">${t('startRace')}</button></div>
    <div class="row"><label><span>${t('exercise')}</span><select data-dev="exercise">${options(EXERCISES[ed].map((n, i) => [i + 1, n]))}</select></label>
    <button type="button" data-go="exercise">${t('startExercise')}</button></div>
    <div class="row" data-of-race><span>${t('follow')}</span>${[0x3b, 0x3c, 0x3d].map((key, i) => `<button type="button" data-go="follow" data-key="${key}">${['RedCat', 'Brutus', ed === 'de' ? 'Max' : 'Snitch'][i]}</button>`).join('')}</div>
    <div class="row"><label><span>${t('unusedSounds')}</span><select data-dev="sound">${options(UNUSED.map((n) => [n, n.toLowerCase()]))}</select></label>
    <button type="button" data-go="sound">${t('listen')}</button></div>
    <button type="button" data-go="back">${t('backToGame')}</button>`;
  const value = (name) => box.querySelector(`[data-dev=${name}]`).value;
  box.querySelector('[data-of-race]').hidden = !(app.sandbox && engine.program === 'rrr');
  box.querySelector('[data-go=back]').hidden = !app.sandbox;
  box.addEventListener('click', (e) => {
    const go = e.target.dataset?.go;
    if (go === 'race' || go === 'exercise') {
      const groep = Number(value('groep'));
      const [world, stage] = value('race').split(':').map(Number);
      app.develop(go === 'race' ? ['rrr'] : ['reken', `M${value('exercise')}`, `G${groep}`], (saves) => saves.set(INF.name, setup(saves, { world, stage, groep })));
    } else if (go === 'follow') app.developKey(Number(e.target.dataset.key));
    else if (go === 'sound') app.unusedSound(value('sound'));
    else if (go === 'back') app.leaveDeveloper();
  });
}
