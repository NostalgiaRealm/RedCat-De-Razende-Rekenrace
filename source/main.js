// Starts the page: the edition first, then the game.
import { App, problem, showBusy, showProgress } from './app.js';
import { fetchOk, onServerBusy } from './fetch-retry.js';
import { GameFiles } from './engine/files.js';
import { loadSaves } from './saves.js';
import { Settings } from './settings.js';
import { LANGUAGES, setLanguage, t } from './strings.js';
import { choose } from './ui/chooser.js';

const RELEASE = JSON.parse(document.getElementById('release').textContent); // written by tools/build-web.mjs
const settings = new Settings();
const query = new URLSearchParams(location.search);
const isDesktop = !/^https?:$/.test(location.protocol);

const ownLanguage = () => settings.get('edition') || (navigator.languages || []).map((l) => l.slice(0, 2)).find((l) => LANGUAGES.includes(l)) || 'nl';

/** import(), but it survives a host that is busy. A failed address is not asked again by itself. */
async function load(address) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await import(attempt ? `${address}?${attempt}` : address);
    } catch (error) {
      if (attempt >= 5) throw error;
      await fetchOk(address, { cache: 'no-store' }); // waits as long as the host asks
    }
  }
}

async function run(edition) {
  setLanguage(edition.id);
  document.title = edition.title;
  showProgress(0);
  onServerBusy(showBusy);
  const url = (file) => new URL(file, document.baseURI).href;
  const files = await GameFiles.open(url('data/'), edition.data);
  const programs = Object.fromEntries(Object.entries(edition.programs).map(([name, { js, wasm }]) => [name, { js: url(js), wasm: url(wasm) }]));
  const app = new App({
    edition, files, programs, load, settings, saves: loadSaves(edition.id), editions: RELEASE.editions,
    choose: (id) => { settings.set('edition', id); location.assign(`${location.pathname}?edition=${id}`); },
    quit: () => (isDesktop ? window.close() : location.assign(location.pathname)),
  });
  window.redcat = app; // for the checks
  if (query.has('seed')) app.engine.seed = Number(query.get('seed'));
  onServerBusy((ms) => { showBusy(ms); app.notice(t('busy'), ms + 1500); });
  await app.start({ intro: !query.has('nointro'), start: query.get('start')?.split(',') });
}

async function start() {
  setLanguage(ownLanguage());
  if (!document.createElement('canvas').getContext('webgl2')) {
    problem(t('noWebGL'));
    return;
  }
  let edition = RELEASE.editions.find((e) => e.id === query.get('edition'));
  if (!edition) {
    document.getElementById('loading').hidden = true;
    edition = await choose(document.getElementById('chooser'), RELEASE.editions, settings);
    document.getElementById('loading').hidden = false;
  }
  settings.set('edition', edition.id);
  await run(edition);
}

start().catch((error) => {
  console.error(error);
  problem(`${t('loadFailed')} (${String(error.message || error).split('\n')[0].slice(0, 200)})`, t('retry'), () => location.reload());
});
