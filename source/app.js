// The game on the page: the size of the picture, every way to play it, and the buttons.
import { build as buildDeveloper } from './ui/developer.js';
import { Engine, STATE } from './engine/engine.js';
import { HUD_BOTTOM, HUD_TOP, Screen, VIEW } from './engine/screen.js';
import { Gamepads, PAD } from './input/gamepad.js';
import { Keyboard, SCAN } from './input/keyboard.js';
import { bindHold, directions, Stick } from './input/touch.js';
import { storeSaves } from './saves.js';
import { t } from './strings.js';
import { moveFocus, Repeat } from './ui/focus.js';
import { NameKeyboard } from './ui/name-keyboard.js';
import { safeAreaInsets } from './ui/safe-area.js';
import { SettingsPanel } from './ui/settings-panel.js';

const $ = (id) => document.getElementById(id);
const icon = (paths) => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  gear: icon('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/><circle cx="12" cy="12" r="6.6"/>'),
  mute: icon('<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path class="loud" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="quiet" d="M16 9.5l5 5M21 9.5l-5 5"/>'),
  pause: icon('<path d="M8 5v14M16 5v14"/>'),
  boost: icon('<path d="M13 2L5 13h6l-1 9 8-12h-6z"/>'),
  rocket: icon('<path d="M4 9h10c3 0 5.5 1.4 7 3-1.500 1.600-4 3-7 3H4l2-3z"/><path d="M8 9l-2-3M8 15l-2 3"/>'),
  skip: icon('<path d="M5 6l7 6-7 6zM12 6l7 6-7 6zM20.5 6v12"/>'),
  horn: icon('<path d="M4 10v4h3l9 4V6l-9 4zM19 9.500v5"/>'),
};
/** Buttons of the game that lead back, in the order B tries them: Terug, Annuleren; Zurück, Abbrechen; Halt. */
const BACK_KEYS = { nl: [SCAN.T, SCAN.A], de: [SCAN.Z, SCAN.A] };
const STOP_KEYS = { nl: SCAN.S, de: SCAN.H };

// So many times a picture is drawn again when nothing follows it: under Wine the window can stay a few pictures behind,
// and a menu then seemed to hang halfway (tools/check-wine-picture.sh).
const AGAIN = 12;

export class App {
  /** options: { edition, editions, files, programs, load, saves, settings, choose(id), quit }. */
  constructor(options) {
    Object.assign(this, options);
    this.canvas = $('canvas');
    this.port = $('port');
    this.screen = new Screen(this.canvas);
    this.screen.mode = this.settings.get('picture');
    this.input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; // what was used last
    this.hidden = false;        // F9
    this.sandbox = false;       // the developer tools were used: nothing is kept
    this.visible = true;
    this.running = true;
    this.asked = false;         // the pause's question is open
    this.shown = null;
    this.releases = [];
    this.drives = new Map();    // the race's keys that touch or the controller hold down: scan code, by what it does
    this.steer = {};            // the same by source: { touch: {left: true}, pad: {} }
    this.misses = [];
    this.engine = new Engine({
      edition: this.edition.id, files: this.files, programs: this.programs, load: this.load, saves: this.saves,
      handlers: {
        present: (...picture) => this.present(...picture),
        rows: () => this.screen.rows(),
        saved: () => this.store(),
        program: (name) => this.programStarts(name),
        loading: (part) => this.showLoading(part),
        missing: (name) => this.missing(name),
        failedToLoad: () => new Promise((resolve) => { problem(t('loadFailed'), t('retry'), resolve); }),
      },
    });
  }

  async start(options) {
    const { engine, settings } = this;
    this.setMaster();
    this.layout();
    this.buildButtons();
    this.bind();
    settings.listeners.add((key) => this.settingChanged(key));
    requestAnimationFrame((now) => this.frame(now));
    try {
      await this.play(options);
    } catch (error) {
      this.fail(error);
    }
    return engine;
  }

  async play(options) {
    const { engine } = this;
    engine.handlers.ended = () => { this.store(); this.quit(); };
    await engine.run(options);
  }

  // What the player keeps. The game writes several files after each other.
  store() {
    if (this.sandbox || this.storing) return;
    this.storing = true;
    queueMicrotask(() => {
      this.storing = false;
      if (!storeSaves(this.edition.id, this.engine.saves) && !this.saidNotSaved) {
        this.saidNotSaved = true;
        this.notice(t('notSaved'), 9000);
      }
    });
  }

  /** A program asked for a file that isn't there. Some it asks for to find out whether it is. */
  missing(name) {
    const upper = name.toUpperCase();
    if (/\.(RRR|SVE|DAT|INF|LST|TMP)$/.test(upper) && upper !== 'TRANS.DAT') return;
    if (upper === 'SB.INS') return;         // the card the PC had; ours is always the same
    if (upper === 'FINISH.WAV') return;     // in the German menu's list, but not on the disc; nothing ever plays it
    this.misses.push(upper);
    console.error(`ERROR: MISS ${upper} (${this.engine.program})`);
  }

  programStarts(name) {
    this.releaseAll();
    this.settlePad();
    this.keys = this.engine.raceKeys();
    this.ownJoystick = this.engine.joystickChosen;
    this.screen.hasView = false;
    this.program = name;
    this.shown = null;
    const pad = this.pads.find();
    if (pad) this.engine.joystick(true, 128, 128, 0);
  }

  // The picture.
  present(memory, screen, w, h, view, vw, vh) {
    const had = this.screen.hasView;
    // memory may have moved since the last time: it is asked for at every picture.
    const bytes = (at, n) => memory.subarray(at, at + n);
    this.screen.take(bytes(screen, w * h * 4), w, h, view ? bytes(view, vw * vh * 4) : null, vw, vh);
    if (Boolean(view) !== had) this.shown = null;
    this.drawn = false;
    if (view) this.draw();      // the race asked for this very moment
  }

  draw() {
    this.drawn = true;
    this.again = AGAIN;
    this.screen.draw();
    this.countFrames(performance.now());
  }

  get touch() {
    const choice = this.settings.get('touch');
    return choice === 'on' || (choice === 'auto' && this.input === 'touch');
  }

  // Where the picture goes, and in a race the buttons: beside it, or under it.
  layout() {
    this.dirty = false;
    const w = Math.max(1, innerWidth);
    const h = Math.max(1, innerHeight);
    const ratio = devicePixelRatio || 1;
    const { canvas, port } = this;
    if (canvas.width !== Math.round(w * ratio)) canvas.width = Math.round(w * ratio);
    if (canvas.height !== Math.round(h * ratio)) canvas.height = Math.round(h * ratio);
    const px = ({ x, y, w: width, h: height }) => ({ x: Math.round(x * ratio), y: Math.round(y * ratio), w: Math.round(width * ratio), h: Math.round(height * ratio) });
    const safe = safeAreaInsets();
    const inside = { x: safe.left, y: safe.top, w: w - safe.left - safe.right, h: h - safe.top - safe.bottom };
    const tall = h > w * 1.15;
    const buttons = this.touch && !this.hidden;
    const style = getComputedStyle(port);
    const size = (name) => {
      const probe = $('probe');
      probe.style.width = style.getPropertyValue(name);
      return probe.getBoundingClientRect().width;
    };
    const stick = size('--stick');
    const under = stick + 24;
    port.classList.toggle('tall', tall);
    port.classList.toggle('touch', buttons);
    let race;
    if (tall) {
      const most = Math.min(inside.w, 480);
      // Each half of the instruments fills the width; on a small tablet they stay readable and no larger.
      const top = { w: most, h: most * HUD_TOP, x: inside.x + (inside.w - most) / 2, y: inside.y };
      const floor = inside.y + inside.h - (buttons ? under : 0);
      const bottom = { w: most, h: most * HUD_BOTTOM, x: top.x, y: floor - most * HUD_BOTTOM };
      const wide = inside.w;
      const track = { x: inside.x, w: wide, y: top.y + (most < wide ? 0 : top.h), h: 0 };
      track.h = (most < wide ? floor : bottom.y) - track.y;
      race = { top: px(top), bottom: px(bottom), track: px(track) };
      if (this.screen.mode === 'whole' && race.track.w >= VIEW.w) {
        const width = Math.floor(race.track.w / VIEW.w) * VIEW.w;
        race.track.x += Math.floor((race.track.w - width) / 2);
        race.track.w = width;
      }
      port.style.setProperty('--floor', `${floor}px`);
      port.style.setProperty('--hud', `${top.y + top.h}px`);
    } else {
      const beside = { ...inside, x: inside.x + (buttons ? under : 0), w: inside.w - (buttons ? 2 * under : 0) };
      const above = { ...inside, h: inside.h - (buttons ? under : 0) };
      const scale = (room) => Math.min(room.w / 640, room.h / 480);
      race = px(scale(beside) >= scale(above) ? beside : above);
    }
    this.screen.mode = this.settings.get('picture');
    this.screen.setLayout({ menu: px(this.menuRoom(inside)), race });
    this.drawn = false;
  }

  /** The menus' room: the port's own buttons are beside or above the picture. */
  menuRoom(inside) {
    const { port } = this;
    port.classList.remove('beside', 'above');
    if (this.hidden) return inside;
    const names = $('name-keyboard');
    let room = inside;
    if (!names.hidden && names.childElementCount && inside.h > inside.w) room = { ...inside, h: inside.h - names.getBoundingClientRect().height - 12 };
    // On a screen of about 4:3 the picture would fill all of it, with buttons of the game in every corner: it leaves
    // a strip for those of the port, on the side where that costs the least.
    const fitted = (r) => Math.min(r.w / 640, r.h / 480);
    const scale = fitted(room);
    const STRIP = 60;
    if ((room.w - 640 * scale) / 2 >= STRIP || room.h - 480 * scale >= 2 * STRIP) return room;
    const beside = { ...room, x: room.x + STRIP, w: room.w - STRIP };
    const above = { ...room, y: room.y + STRIP, h: room.h - STRIP };
    const side = fitted(beside) >= fitted(above);
    port.classList.add(side ? 'beside' : 'above');
    return side ? beside : above;
  }

  setMaster() { this.engine.audio.setMaster(this.settings.get('volume') / 100, this.settings.get('mute')); }

  settingChanged(key) {
    if (key === 'volume' || key === 'mute') this.setMaster();
    if (key === 'fullscreen') this.fillScreen();
    if (key === 'touch' && this.settings.get('touch') === 'on') this.input = 'touch';
    this.dirty = true;
    this.shown = null;
  }

  fillScreen() {
    const page = document.documentElement;
    const now = document.fullscreenElement || document.webkitFullscreenElement;
    const wanted = this.settings.get('fullscreen');
    try {
      if (wanted && !now) (page.requestFullscreen || page.webkitRequestFullscreen)?.call(page, { navigationUI: 'hide' })?.catch?.(() => {});
      if (!wanted && now) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
    } catch { /* not possible here */ }
  }

  // Driving with touch or the controller: the keys the player chose for the keyboard.
  /** from: 'touch' or 'pad'; what: { left, right, forward, back, boost, rocket, horn }. */
  hold(from, what) {
    this.steer[from] = what;
    const now = { ...this.steer.touch };
    for (const [name, on] of Object.entries(this.steer.pad || {})) now[name] ||= on;
    for (const name of ['left', 'right', 'forward', 'back', 'boost', 'rocket', 'horn']) {
      const down = Boolean(now[name]);
      if (down === this.drives.has(name)) continue;
      if (down) {
        const scan = name === 'horn' ? SCAN.T : this.keys[name];
        this.drives.set(name, scan);
        this.engine.key(scan, true);
      } else {
        this.engine.key(this.drives.get(name), false);
        this.drives.delete(name);
      }
    }
  }

  touchDrive() {
    if (this.running) this.hold('touch', { ...directions(...this.thumb), ...this.pressed });
  }

  // Buttons and keys.
  buildButtons() {
    const names = { gear: 'settings', mute: 'mute', pause: 'pause', boost: 'boost', rocket: 'rocket', horn: 'horn' };
    for (const [id, word] of Object.entries(names)) {
      $(id).innerHTML = ICONS[id];
      $(id).setAttribute('aria-label', t(word));
      $(id).title = t(word);
    }
    $('stick').setAttribute('aria-label', t('drive'));
    $('skip').innerHTML = `<span>${t('skip')}</span>${ICONS.skip}`;
    $('skip').setAttribute('aria-label', t('skip'));
    this.thumb = [0, 0];
    this.stick = new Stick($('stick'), (x, y) => { this.thumb = [x, y]; this.touchDrive(); });
    this.pressed = {};
    for (const id of ['boost', 'rocket', 'horn']) this.releases.push(bindHold($(id), (down) => { this.pressed[id] = down; this.touchDrive(); }));
    const press = (id, action) => $(id).addEventListener('click', (e) => { e.preventDefault(); $(id).blur(); action(); });
    press('gear', () => this.openPanel());
    press('mute', () => this.settings.set('mute', !this.settings.get('mute')));
    press('pause', () => this.ask());
    press('skip', () => this.skip());
    this.names = new NameKeyboard($('name-keyboard'), {
      letter: (code) => this.engine.letter(code),
      enter: () => this.engine.press(SCAN.Enter),
      erase: () => this.engine.press(SCAN.Backspace),
    });
    this.panel = new SettingsPanel($('settings'), this.settings, {
      closed: () => {
        this.settlePad();
        this.canvas.focus({ preventScroll: true });
        this.updateRunning();
      },
      editions: this.editions, edition: this.edition.id, choose: this.choose,
      developer: { build: (box) => buildDeveloper(box, this) },
    });
    this.repeat = new Repeat();
    this.pads = new Gamepads(() => this.settings.get('deadzone') / 100);
    this.pointer = [320, 240];
  }

  /** Starts a program from the developer tools, with a copy of what the player has; nothing is kept from now on. */
  develop(start, prepare) {
    const { engine } = this;
    this.sandbox = true;
    engine.saves = new Map([...engine.saves].map(([name, bytes]) => [name, bytes.slice()]));
    prepare(engine.saves);
    this.panel.close();
    engine.stop();
    this.play({ start }).catch((error) => this.fail(error));
  }

  developKey(scan) {
    this.panel.close();
    this.engine.key(scan, true);
    setTimeout(() => this.engine.key(scan, false), 150);
  }

  /** A sound of SNDRCS.IMG by its name. */
  async unusedSound(name) {
    const { files, audio } = this.engine;
    const get = async (file, at, n) => {
      await Promise.all(files.needed(file, at, n).map((i) => files.load(i)));
      return files.read(file, at, n);
    };
    const list = await get('SNDRCS.IND', 0, files.size('SNDRCS.IND'));
    const v = new DataView(list.buffer, list.byteOffset, list.length);
    const rows = Array.from({ length: v.getUint16(0, true) }, (_, i) => ({ name: String.fromCharCode(...list.subarray(2 + i * 24, 22 + i * 24)).split('\0')[0], at: v.getUint32(22 + i * 24, true) }));
    const i = rows.findIndex((r) => r.name === name);
    const end = rows[i + 1]?.at ?? files.size('SNDRCS.IMG');
    const wav = await get('SNDRCS.IMG', rows[i].at, end - rows[i].at);
    await audio.sample(wav.slice().buffer);
  }

  leaveDeveloper() { this.choose(this.edition.id); }

  openPanel() {
    if (this.panel.isOpen) return;
    this.closeQuestion();
    this.hidden = false;
    this.port.hidden = false;
    this.releaseAll();
    this.settlePad();
    this.panel.open();
    this.updateRunning();
  }

  /** The pause of a race: go on, or stop it. */
  ask(stop = false) {
    if (this.asked || this.panel.isOpen || !(this.engine.state & STATE.RACE)) return;
    this.asked = true;
    this.releaseAll();
    this.settlePad();
    const box = $('paused');
    box.innerHTML = `<h2>${t('pause')}</h2><button type="button" data-do="on">${t('goOn')}</button><button type="button" data-do="stop">${t('stopRace')}</button>`;
    box.querySelector('[data-do=on]').addEventListener('click', () => this.closeQuestion());
    box.querySelector('[data-do=stop]').addEventListener('click', () => {
      this.closeQuestion();
      this.engine.press(SCAN.Escape);
    });
    this.hidden = false;
    this.port.hidden = false;
    box.hidden = false;
    box.querySelector(`[data-do=${stop ? 'stop' : 'on'}]`).focus({ preventScroll: true });
    this.updateRunning();
  }

  closeQuestion() {
    if (!this.asked) return;
    this.asked = false;
    $('paused').hidden = true;
    this.settlePad();
    this.canvas.focus({ preventScroll: true });
    this.updateRunning();
  }

  toggleOverlays() {
    this.hidden = !this.hidden;
    if (this.hidden) {
      if (this.panel.isOpen) this.panel.close();
      this.closeQuestion();
      if (this.port.contains(document.activeElement)) document.activeElement.blur();
      this.releaseAll();
    }
    this.port.hidden = this.hidden;
    this.shown = null;
    this.dirty = true;
  }

  releaseAll() {
    for (const release of this.releases) release();
    this.stick?.release();
    this.pressed = {};
    this.steer = {};
    this.drives.clear();
    if (this.keyboard) {
      for (const scan of this.keyboard.held.values()) this.engine.key(scan, false);
      this.keyboard.clear();
    }
    this.engine.releaseKeys();
    this.engine.button(1, false);
    this.engine.button(2, false);
  }

  settlePad() {
    this.pads?.settle();
    this.repeat?.clear();
    this.padHolds = false;
    if (this.steer.pad) this.hold('pad', {});
  }

  updateRunning() {
    const running = this.visible && !this.panel.isOpen && !this.asked && !this.stopped;
    if (running === this.running) return;
    this.running = running;
    this.engine.paused = !running;
    this.engine.audio.pause(!running);
    if (running) this.engine.audio.unlock();
    this.shown = null;
  }

  use(input) {
    if (this.input === input) return;
    this.input = input;
    this.shown = null;
    this.dirty = true;
  }

  get skippable() { return this.running && (this.engine.state & (STATE.FILM | STATE.SKIP)) !== 0; }

  /**
   * True for a moment longer: who wants to skip just as the speech ends must not press what comes after it. In the
   * Dutch menu E ends the game.
   */
  get skipping() { return this.skippable || performance.now() - (this.skippedAt || -1e9) < 400; }

  /** Ends what is said or shown now; where the game asks for keys or the joystick, gives that up. */
  skip() {
    if (this.skippable) this.engine.skip();
    else if (this.running && this.engine.state & (STATE.ASKS_KEY | STATE.ASKS_JOYSTICK)) this.engine.press(SCAN.Escape);
  }

  bind() {
    const { canvas, engine } = this;
    this.keyboard = new Keyboard(window, {
      key: (scan, down) => {
        if (!this.running) return;
        this.use('keys');
        engine.key(scan, down);
      },
      repeat: (scan) => { if (this.running) engine.press(scan); },
      letter: (code) => engine.letter(code),
      isTyping: () => this.running && (engine.state & STATE.TYPING) !== 0,
      isDriving: () => (engine.state & STATE.RACE) !== 0,
      special: (e) => this.specialKey(e),
    });
    const gesture = () => { if (this.running) engine.audio.unlock(); };
    for (const type of ['pointerdown', 'pointerup', 'keydown', 'touchend']) window.addEventListener(type, gesture, { capture: true, passive: true });

    // The mouse, or a finger, on the picture. Three fingers bring the hidden buttons back.
    const fingers = new Set();
    let skipped = false;
    const point = (e) => {
      const ratio = devicePixelRatio || 1;
      this.pointer = this.screen.point(e.clientX * ratio, e.clientY * ratio);
      engine.pointer(...this.pointer);
    };
    canvas.addEventListener('pointermove', (e) => { if (e.isPrimary && !skipped) point(e); });
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fingers.add(e.pointerId);
      this.use(e.pointerType === 'touch' ? 'touch' : 'keys');
      if (fingers.size === 3) {
        engine.button(1, false);
        this.toggleOverlays();
        return;
      }
      if (!this.running || !e.isPrimary) return;
      if (this.skipping) {
        skipped = true;
        this.skip();
        return;
      }
      if (engine.state & STATE.ASKS_ENTER) {
        skipped = true;
        engine.press(SCAN.Enter);
        return;
      }
      point(e);
      engine.button(e.button === 2 ? 2 : 1, true);
    });
    const up = (e) => {
      if (!fingers.delete(e.pointerId)) return;
      if (!e.isPrimary) return;
      skipped = false;
      engine.button(e.button === 2 ? 2 : 1, false);
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.use('touch'); }, { capture: true });

    const resized = () => { this.dirty = true; };
    window.addEventListener('resize', resized);
    window.visualViewport?.addEventListener('resize', resized);
    screen.orientation?.addEventListener?.('change', () => { this.releaseAll(); resized(); });
    document.addEventListener('fullscreenchange', () => {
      resized();
      const on = Boolean(document.fullscreenElement);
      // Leaving it with Esc is a choice too.
      if (this.settings.get('fullscreen') !== on) this.settings.set('fullscreen', on);
    });
    const seen = () => {
      this.visible = document.visibilityState === 'visible' && document.hasFocus();
      if (!this.visible) this.releaseAll();
      this.updateRunning();
    };
    document.addEventListener('visibilitychange', seen);
    window.addEventListener('blur', seen);
    window.addEventListener('focus', seen);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.fail(new Error('the graphics card was lost'));
    });
    $('paused').addEventListener('keydown', (e) => {
      if (/^Arrow/.test(e.code)) moveFocus($('paused'), 0, /Up|Left/.test(e.code) ? -1 : 1);
      else if (e.code === 'Escape' || e.code === 'KeyP') this.closeQuestion();
      else {
        if (e.code !== 'F9') e.stopPropagation(); // Enter, Space and Tab are for the buttons here
        return;
      }
      e.preventDefault();
      e.stopPropagation();
    });
  }

  specialKey(e) {
    if (e.code === 'F9') {
      if (!e.repeat) this.toggleOverlays();
      return true;
    }
    if (this.asked) return false;
    if (!this.running) return true;
    const { state } = this.engine;
    if (e.key?.toUpperCase() === 'E' && !(state & STATE.TYPING) && this.skipping) {
      if (!e.repeat) this.skip();
      return true;
    }
    if (e.key?.toUpperCase() === 'P' && state & STATE.RACE) {
      if (!e.repeat) this.ask();
      return true;
    }
    return false;
  }

  // The controller, once per picture.
  readPad(now) {
    const pad = this.pads.read();
    if (!pad) return;
    if (pad.lost) {
      this.settlePad();
      this.engine.button(1, false);
      this.engine.joystick(false, 0, 0, 0);
      if (this.running && this.input === 'pad') this.ask();
      return;
    }
    // The original's own joystick screen reads the first stick and two buttons.
    const raw = (v) => Math.round((Math.max(-1, Math.min(1, v)) + 1) * 128);
    this.engine.joystick(true, raw(pad.x), raw(pad.y), Number(pad.held(PAD.A)) | Number(pad.held(PAD.B)) << 1);
    if (pad.used) this.use('pad');
    if (this.panel.isOpen) {
      this.panel.pad(pad, now);
      return;
    }
    const step = this.repeat.step(pad.x, pad.y, now);
    if (this.asked) {
      if (step) moveFocus($('paused'), 0, step[1] || step[0]);
      if (pad.pressed(PAD.A)) document.activeElement?.click?.();
      else if (pad.pressed(PAD.B) || pad.pressed(PAD.START)) this.closeQuestion();
      return;
    }
    if (!this.running) return;
    if (pad.pressed(PAD.R3)) this.toggleOverlays();
    if (pad.pressed(PAD.L3)) {
      this.openPanel();
      return;
    }
    const { engine } = this;
    const { state } = engine;
    if (state & STATE.RACE) {
      this.hold('pad', {
        // With the joystick chosen in the game's menu the race reads the stick, A and B itself, as the player set them.
        ...(this.ownJoystick ? {} : directions(pad.x, pad.y)),
        boost: (!this.ownJoystick && pad.held(PAD.A)) || pad.held(PAD.RT), rocket: (!this.ownJoystick && pad.held(PAD.B)) || pad.held(PAD.LT), horn: pad.held(PAD.Y),
      });
      if (pad.pressed(PAD.X)) this.skip();
      if (pad.pressed(PAD.START)) this.ask();
      if (pad.pressed(PAD.BACK)) this.ask(true);
      return;
    }
    if (this.steer.pad) this.hold('pad', {});
    if (this.skipping && [PAD.X, PAD.A, PAD.B, PAD.START].some((n) => pad.pressed(n))) {
      this.skip();
      this.settlePad();
      return;
    }
    if (state & STATE.ASKS_ENTER) {
      if ([PAD.A, PAD.B, PAD.X, PAD.START].some((n) => pad.pressed(n))) {
        engine.press(SCAN.Enter);
        this.settlePad();
      }
      return;
    }
    if (state & (STATE.ASKS_KEY | STATE.ASKS_JOYSTICK)) {
      // To calibrate the joystick the game itself reads the stick, A and B.
      if (pad.pressed(PAD.BACK) || pad.pressed(PAD.X) || (state & STATE.ASKS_KEY && pad.pressed(PAD.B))) engine.press(SCAN.Escape);
      return;
    }
    if (this.names.isOpen) {
      if (step) this.names.move(...step);
      if (pad.pressed(PAD.A)) this.names.press();
      if (pad.pressed(PAD.X) || pad.pressed(PAD.B)) this.names.erase();
      if (pad.pressed(PAD.START)) engine.press(SCAN.Enter);
      return;
    }
    // The pointer: the right stick moves it, the left one and the D-pad go from one button of the game to the next.
    const passed = Math.min(50, now - (this.padAt || now));
    this.padAt = now;
    if (pad.rightX || pad.rightY) {
      const speed = (this.settings.get('pointer') / 100) * 0.5 * passed;
      const [x, y] = this.padPoint || engine.pointerAt;
      this.padPoint = [Math.max(0, Math.min(639, x + pad.rightX * Math.abs(pad.rightX) * speed)), Math.max(0, Math.min(479, y + pad.rightY * Math.abs(pad.rightY) * speed))];
      engine.pointer(Math.round(this.padPoint[0]), Math.round(this.padPoint[1]));
    } else {
      this.padPoint = null;
      if (step) this.jump(...step);
    }
    const holds = pad.held(PAD.A);
    if (holds !== Boolean(this.padHolds)) {
      this.padHolds = holds;
      engine.button(1, holds);
    }
    if (pad.pressed(PAD.B) || pad.pressed(PAD.BACK)) this.goBack();
    if (pad.pressed(PAD.START)) this.openPanel();
  }

  /** To the nearest button of the game in a direction. */
  jump(dx, dy) {
    const { engine } = this;
    const [x, y] = engine.pointerAt;
    let best = null;
    let least = Infinity;
    for (const { x1, y1, x2, y2 } of engine.areas()) {
      const [ax, ay] = [(x1 + x2) / 2, (y1 + y2) / 2];
      if (x >= x1 && x <= x2 && y >= y1 && y <= y2) continue;
      const along = dx ? (ax - x) * dx : (ay - y) * dy;
      if (along < 4) continue;
      const distance = along + Math.abs(dx ? ay - y : ax - x) * 2.5;
      if (distance < least) [best, least] = [[ax, ay], distance];
    }
    if (best) engine.pointer(Math.round(best[0]), Math.round(best[1]));
  }

  goBack() {
    const { engine } = this;
    const there = new Set(engine.areas().map((a) => a.key));
    const keys = [...BACK_KEYS[this.edition.id], ...(this.program === 'reken' ? [STOP_KEYS[this.edition.id]] : [])];
    const key = keys.find((k) => there.has(k));
    if (key) engine.press(key);
  }

  // Which buttons there are now.
  showButtons(state) {
    const { touch, settings } = this;
    const race = Boolean(state & STATE.RACE) && this.screen.hasView;
    this.port.classList.toggle('race', race);
    $('corner').hidden = false;
    $('mute').classList.toggle('off', settings.get('mute'));
    $('mute').setAttribute('aria-pressed', String(settings.get('mute')));
    $('pause').hidden = !race;
    $('drive').hidden = !touch || !race;
    const asks = Boolean(state & (STATE.ASKS_KEY | STATE.ASKS_JOYSTICK)); // without a keyboard there is no other way back
    $('skip').hidden = !asks && (!(state & (STATE.FILM | STATE.SKIP)) || !settings.get('skipButton'));
    $('skip').firstElementChild.textContent = t(asks ? 'cancel' : 'skip');
    $('skip').setAttribute('aria-label', t(asks ? 'cancel' : 'skip'));
    $('fps').hidden = !settings.get('fps');
    const typing = state & STATE.TYPING && this.input !== 'keys';
    if (typing && !this.names.isOpen) this.names.open(this.input === 'pad');
    else if (!typing) this.names.close();
    if (!touch || !race) this.stick.release();
    this.dirty = true;
  }

  countFrames(now) {
    this.frames = (this.frames || 0) + 1;
    if (!this.countedAt) this.countedAt = now;
    if (now - this.countedAt < 500) return;
    this.fps = (this.frames * 1000) / (now - this.countedAt);
    $('fps').textContent = `${Math.round(this.fps)} FPS`;
    this.frames = 0;
    this.countedAt = now;
  }

  showLoading(part) {
    if (part === null) {
      this.waitsSince = 0;
      $('loading').hidden = true;
      return;
    }
    this.waitsSince ||= performance.now();
    if (performance.now() - this.waitsSince > 250) showProgress(part);
  }

  frame(now) {
    if (this.stopped) return;
    requestAnimationFrame((next) => this.frame(next));
    try {
      this.readPad(now);
      const { state } = this.engine;
      if (this.skippable) this.skippedAt = now;
      const shown = `${state} ${this.screen.hasView} ${this.input}`;
      if (shown !== this.shown) {
        this.shown = shown;
        this.showButtons(state);
      }
      if (this.dirty) this.layout();
      if (!this.drawn) this.draw();
      else {
        if (this.again-- > 0) this.screen.draw();
        if (!this.screen.hasView) this.countFrames(now);        // a menu that stands still is not slow
      }
    } catch (error) {
      this.fail(error);
    }
  }

  notice(text, ms) {
    $('notice').textContent = text;
    $('notice').hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => { $('notice').hidden = true; }, ms);
  }

  fail(error) {
    if (this.stopped) return;
    this.stopped = true;
    console.error(error);
    this.engine.paused = true;
    this.engine.audio.pause(true);
    problem(`${t('failed')} (${String(error.message || error).split('\n')[0].slice(0, 200)})`, t('restart'), () => location.reload());
  }
}

let busyUntil = 0;
/** The server refuses requests: say so under the bar for this long. */
export function showBusy(ms) { busyUntil = performance.now() + ms; }

export function showProgress(part) {
  $('loading').hidden = false;
  $('loading-text').textContent = performance.now() < busyUntil ? t('busy') : `${t('loading')} ${Math.round(part * 100)}%`;
  $('loading-bar').firstElementChild.style.width = `${part * 100}%`;
}

export function problem(text, action, handler) {
  const box = $('problem');
  const line = document.createElement('p');
  line.textContent = text;
  box.replaceChildren(line);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = action;
    button.addEventListener('click', () => {
      box.hidden = true;
      handler();
    });
    box.append(button);
  }
  box.hidden = false;
  box.querySelector('button')?.focus();
}
