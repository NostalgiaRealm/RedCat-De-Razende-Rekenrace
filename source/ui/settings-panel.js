// The port's settings, behind the cogwheel. The race stands still while they are open, and every
// change shows at once.
import { t } from '../strings.js';
import { MODES } from '../engine/screen.js';
import { change, moveRow, Repeat } from './focus.js';
import { PAD } from '../input/gamepad.js';

const KEYS = () => [
  [t('drive'), '← → ↑ ↓', 'L · ✚'],
  [t('boost'), 'Enter', 'A · RT'],
  [t('rocket'), 'Shift →', 'B · LT'],
  [t('horn'), 'T', 'Y'],
  [t('pause'), 'P', 'Start'],
  [t('stopRace'), 'S / Esc', 'Back'],
  [t('point'), '🖱', 'R'],
  [t('jump'), '', 'L · ✚'],
  [t('click'), '🖱', 'A'],
  [t('back'), '', 'B'],
  [t('skip'), 'E', 'X'],
  [t('settings'), '⚙', 'L3'],
  [t('hide'), 'F9', `R3 · ${t('hideTouch')}`],
];

export class SettingsPanel {
  /** actions: closed(), editions, edition: the id of this one, choose(id), developer: { open(what) }. */
  constructor(root, settings, actions) {
    this.root = root;
    this.settings = settings;
    this.actions = actions;
    this.repeat = new Repeat();
    root.addEventListener('keydown', (e) => {
      if (e.code === 'F9') return; // for the whole page
      e.stopPropagation();
      if (e.code === 'Escape' && !e.repeat) {
        e.preventDefault();
        this.close();
      }
    });
    root.addEventListener('keyup', (e) => e.stopPropagation());
    root.addEventListener('input', (e) => this.read(e.target));
    root.addEventListener('change', (e) => this.read(e.target));
  }

  get isOpen() { return !this.root.hidden; }

  build() {
    const s = this.settings;
    const select = (key, label, options) => `<label><span>${label}</span><select data-key="${key}">${options.map(([v, text]) => `<option value="${v}"${String(s.get(key)) === String(v) ? ' selected' : ''}>${text}</option>`).join('')}</select></label>`;
    const range = (key, label, min, max, step) => `<label><span>${label}</span><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" value="${s.get(key)}"><output data-of="${key}"></output></label>`;
    const check = (key, label) => `<label class="check"><input type="checkbox" data-key="${key}"${s.get(key) ? ' checked' : ''}><span>${label}</span></label>`;
    const page = document.documentElement;
    const canFill = page.requestFullscreen || page.webkitRequestFullscreen;
    this.root.innerHTML = `
      <header><h2>${t('settings')}</h2><button type="button" class="close" data-do="close">${t('close')}</button></header>
      <div class="rows">
      <section><h3>${t('language')}</h3>
        <label><span>${t('language')}</span><select id="edition">${this.actions.editions.map((e) => `<option value="${e.id}"${e.id === this.actions.edition ? ' selected' : ''}>${e.label}</option>`).join('')}</select></label>
        <p class="note">${t('languageNote')}</p>
        <h3>${t('picture')}</h3>
        ${select('picture', t('scaling'), MODES.map((m) => [m, t(m)]))}
        ${check('fps', t('fps'))}
        ${canFill ? check('fullscreen', t('fullscreen')) : ''}
        <h3>${t('sound')}</h3>
        ${range('volume', t('volume'), 0, 100, 5)}
        ${check('mute', t('mute'))}
      </section>
      <section><h3>${t('controls')}</h3>
        ${select('touch', t('touch'), [['auto', t('automatic')], ['on', t('on')], ['off', t('off')]])}
        ${range('deadzone', t('deadzone'), 0, 50, 5)}
        ${range('pointer', t('pointer'), 25, 200, 25)}
        ${check('skipButton', t('skipButton'))}
        <details><summary>${t('keys')}</summary><table><tr><th>${t('action')}</th><th>${t('keyboard')}</th><th>${t('controller')}</th></tr>
        ${KEYS().map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join('')}</tr>`).join('')}</table></details>
      </section>
      <section class="full">
        ${check('developer', t('developer'))}
        <div id="developer"></div>
        <details><summary>${t('about')}</summary><p class="note">${t('aboutText')}</p></details>
      </section></div>`;
    this.root.querySelector('[data-do=close]').addEventListener('click', () => this.close());
    this.root.querySelector('#edition').addEventListener('change', (e) => {
      if (e.target.value !== this.actions.edition) this.actions.choose(e.target.value);
    });
    this.show();
  }

  buildDeveloper() {
    const box = this.root.querySelector('#developer');
    if (!this.settings.get('developer')) {
      box.replaceChildren();
      return;
    }
    if (box.children.length) return;
    box.innerHTML = `<p class="note">${t('developerNote')}</p>`;
  }

  read(input) {
    const { key } = input.dataset;
    if (!key) return;
    const before = this.settings.get(key);
    this.settings.set(key, input.type === 'checkbox' ? input.checked : typeof before === 'number' ? Number(input.value) : input.value);
    this.show();
  }

  show() {
    const s = this.settings;
    for (const key of ['volume', 'deadzone', 'pointer']) this.root.querySelector(`[data-of=${key}]`).textContent = `${s.get(key)}%`;
    const full = this.root.querySelector('[data-key=fullscreen]');
    if (full) full.checked = s.get('fullscreen');
    this.buildDeveloper();
  }

  open() {
    if (this.isOpen) return;
    this.root.hidden = false;
    this.build();
    this.repeat.clear();
    this.root.querySelector('select').focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.actions.closed();
  }

  pad(pad, now) {
    if (pad.pressed(PAD.B) || pad.pressed(PAD.L3) || pad.pressed(PAD.START)) {
      this.close();
      return;
    }
    const step = this.repeat.step(pad.x, pad.y, now);
    const at = document.activeElement;
    if (step && step[1]) moveRow(this.root, step[1]);
    else if (step && this.root.contains(at)) change(at, step[0]);
    if (pad.pressed(PAD.A) && this.root.contains(at)) at.click();
  }
}
