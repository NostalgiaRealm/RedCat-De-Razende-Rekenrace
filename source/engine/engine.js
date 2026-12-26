// Runs the programs of the game one after another, as MOTOR.EXE did, and is the PC they run on (port/platform/host.h).
import { fetchOk } from '../fetch-retry.js';
import { Audio } from './audio.js';

/** What the player can do now: the bits of pc_state in port/platform/pc.c. */
export const STATE = { TYPING: 1, FILM: 2, SKIP: 4, RACE: 8, LIGHTS: 16, ASKS_KEY: 32, ASKS_JOYSTICK: 64, ASKS_ENTER: 128 };

const MENU = { nl: 'rrrmenu', de: 'rrrm' };
const RACE = 40;
const MENU_AGAIN = 42;
const SUMS = 43;
/** RRRIO.INF: what the programs tell each other. */
export const INF = { name: 'RRRIO.INF', size: 0x228, joystick: 0x34, keys: 0x50 };

export class Engine {
  /**
   * files: GameFiles; programs: { name: { js, wasm } }, addresses; load(address): import() that survives a busy host;
   * saves: { name: bytes }; handlers: present(memory, screen, w, h, view, vw, vh), rows(), saved(), program(name), loading(progress or null),
   * missing(name), ended(), failed(error).
   */
  constructor({ edition, files, programs, load, saves, handlers }) {
    Object.assign(this, { edition, files, programs, load, handlers });
    this.saves = new Map(Object.entries(saves));
    this.audio = new Audio();
    this.paused = false;
    this.module = null;
    this.program = null;
    this.compiled = new Map();
    this.log = [];
    this.generation = 0;
    this.down = new Set();
  }

  // ---- the order of the programs --------------------------------------------------------------------

  /** options: { intro: false } goes to the menu at once; { start: [program, ...arguments] } to anything else. */
  async run({ intro = true, start = null, extra = [] } = {}) {
    let first = true;           // MOTOR tells the Dutch menu once that the game has just been started: it asks for a name
    let next = start || (intro ? ['intro'] : null);
    let code = MENU_AGAIN;
    for (;;) {
      if (next) {
        code = await this.start(next[0], [...next.slice(1), ...extra]);
        if (code === null) return;
        if (next[0] === 'intro') {
          // The German motor stops when its intro was left with Esc and more: no such code comes from this one.
          code = MENU_AGAIN;
        }
      }
      if (code === RACE) next = ['rrr'];
      else if (code === SUMS) next = ['reken'];
      else if (code === MENU_AGAIN) {
        next = [MENU[this.edition], ...(this.edition === 'nl' ? (first ? ['/1'] : []) : first ? [] : ['/MENU'])];
        first = false;
      } else break;
    }
    this.handlers.ended();
  }

  /** Runs one program to its end and gives its exit code; null when it was cut off. */
  async start(name, args) {
    const mine = ++this.generation;
    const { files, handlers } = this;
    const first = files.packsOf(name);
    this.program = null;
    const waiting = setInterval(() => handlers.loading(files.progress(first)), 100);
    let make;
    let wasm;
    try {
      [{ default: make }, wasm] = await Promise.all([this.load(this.programs[name].js), this.compile(name), ...first.map((i) => files.load(i))]);
    } finally {
      clearInterval(waiting);
    }
    if (mine !== this.generation) return null;
    handlers.loading(null);
    let done;
    let failed;
    const over = new Promise((resolve, reject) => { done = resolve; failed = reject; });
    this.cut = () => done(null);
    const print = (text) => {
      this.log.push(text);
      if (this.log.length > 2000) this.log.splice(0, 1000);
    };
    const module = await make({
      print, printErr: print, onAbort: (what) => failed(new Error(`${name}: ${what}`)),
      onExit: (code) => done(code),
      instantiateWasm: (imports, ready) => {
        WebAssembly.instantiate(wasm, imports).then((instance) => ready(instance, wasm), failed);
        return {};
      },
    });
    if (mine !== this.generation) return null;          // stopped while it was being made
    module.host = this.host(mine, done);
    this.module = module;
    this.down.clear();
    this.program = name;
    handlers.program(name);
    this.prefetch(name);
    const seed = this.seed === undefined ? [] : ['--seed', String(this.seed)];
    try {
      const result = module.callMain([...seed, ...args]);
      if (result?.catch) result.catch(failed);
    } catch (error) {
      if (error?.name !== 'ExitStatus') throw error;
    }
    const code = await over;
    if (this.module === module) this.module = null;
    this.audio.stop();
    return code;
  }

  compile(name) {
    if (!this.compiled.has(name)) {
      const loading = (async () => {
        const response = await fetchOk(this.programs[name].wasm);
        if (WebAssembly.compileStreaming && response.headers.get('Content-Type') === 'application/wasm') return WebAssembly.compileStreaming(response);
        return WebAssembly.compile(await response.arrayBuffer());
      })();
      loading.catch(() => this.compiled.delete(name));
      this.compiled.set(name, loading);
    }
    return this.compiled.get(name);
  }

  /** What is likely to come next, while the player is busy here. */
  async prefetch(name) {
    if (navigator.connection?.saveData) return;
    const { files } = this;
    const menu = MENU[this.edition];
    const order = name === 'intro' ? [[menu, 'first']] : name === menu ? [['rrr', 'first'], ['reken', 'first'], [menu, 'later']] : name === 'rrr' ? [['reken', 'first'], ['rrr', 'later']] : [['rrr', 'first'], ['rrr', 'later']];
    if (name === 'intro') await files.prefetch(files.packsOf('intro', 'later'));
    for (const [program, part] of order) {
      this.compile(program).catch(() => {});
      this.load(this.programs[program].js).catch(() => {});
      await files.prefetch(files.packsOf(program, part));
    }
  }

  /** Ends the program that runs, without its own ending. */
  stop() {
    this.generation++;
    this.module = null;
    this.audio.stop();
    this.cut?.();
  }

  // ---- the PC ---------------------------------------------------------------------------------------

  host(mine, done) {
    const { files, saves, audio, handlers } = this;
    const forever = () => new Promise(() => {});
    const gone = () => mine !== this.generation;
    const engine = this;
    const upper = (name) => name.toUpperCase();
    return {
      size: (name) => saves.get(upper(name))?.length ?? files.size(upper(name)),
      read: (name, at, n) => saves.get(upper(name))?.subarray(at, at + n) ?? files.read(upper(name), at, n),
      fetch: async (name, at, n) => {
        const packs = files.needed(upper(name), at, n);
        const shown = setInterval(() => { if (!gone()) handlers.loading(files.progress(packs)); }, 250);
        try {
          for (;;) {
            try {
              await Promise.all(packs.map((i) => files.load(i)));
              return;
            } catch (error) {
              await handlers.failedToLoad(error);       // until the player asks again
            }
          }
        } finally {
          clearInterval(shown);
          if (gone()) await forever();
          handlers.loading(null);
        }
      },
      write: (name, bytes) => { saves.set(upper(name), bytes); handlers.saved(); },
      remove: (name) => { saves.delete(upper(name)); handlers.saved(); },
      find: (extension, nth) => [...saves.keys()].filter((n) => n.endsWith(upper(extension))).sort()[nth] ?? null,
      sleep: async (ms) => {
        await new Promise((resolve) => { setTimeout(resolve, ms); });
        if (gone()) await forever();
      },
      frame: async () => {
        // A page that is hidden gets no pictures; the game waits then, but must be able to find that out.
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, 250);
          requestAnimationFrame(() => { clearTimeout(timer); resolve(); });
        });
        if (gone()) await forever();
      },
      get paused() { return engine.paused; },
      present: (...picture) => handlers.present(...picture),
      viewHeight: () => handlers.rows(),
      audioQueued: () => audio.queued(),
      audioPlay: (bytes, rate, channels) => audio.play(bytes, rate, channels),
      audioStop: () => audio.stop(),
      event: (what, value) => {
        if (what === 'exit') done(value);
        else if (value < 0) handlers.missing(what);
      },
    };
  }

  // ---- what the player does -------------------------------------------------------------------------

  get state() { return this.module && this.program ? this.module._pc_state() : 0; }

  key(scan, down) {
    if (down) this.down.add(scan);
    else this.down.delete(scan);
    this.module?._pc_key(scan, down ? 1 : 0);
  }

  /** Every key that is down goes up. */
  releaseKeys() { for (const scan of [...this.down]) this.key(scan, false); }

  press(scan) {
    this.key(scan, true);
    this.key(scan, false);
  }

  /** Ends what is said or shown, if the program listens for that at this very moment. */
  skip() { this.module?._pc_skip(); }

  letter(code) { this.module?._pc_char(code); }

  pointer(x, y) { this.module?._pc_mouse(x, y); }

  button(n, down) { this.module?._pc_button(n, down ? 1 : 0); }

  joystick(there, x, y, buttons) { this.module?._pc_joystick(there ? 1 : 0, x, y, buttons); }

  get pointerAt() { return this.module ? [this.module._pc_mouse_x(), this.module._pc_mouse_y()] : [320, 240]; }

  /** Where a click does something: [{ x1, y1, x2, y2, key }]. */
  areas() {
    const m = this.module;
    if (!m) return [];
    const at = m._pc_areas() >> 1;
    const heap = new Int16Array(m.HEAPU8.buffer);
    return Array.from({ length: heap[at] }, (_, i) => {
      const [x1, y1, x2, y2, key] = heap.subarray(at + 1 + i * 5, at + 6 + i * 5);
      return { x1, y1, x2, y2, key };
    });
  }

  /** The keys the player chose for the race, from RRRIO.INF. */
  /** True when the player chose the joystick in the game's own menu: the race then reads it by itself. */
  get joystickChosen() {
    const data = this.saves.get(INF.name);
    return Boolean(data && data.length >= INF.keys && new DataView(data.buffer, data.byteOffset).getInt32(INF.joystick, true));
  }

  raceKeys() {
    const data = this.saves.get(INF.name);
    if (!data || data.length < INF.keys + 24) return { boost: 0x1c, rocket: 0x36, left: 0x4b, right: 0x4d, forward: 0x48, back: 0x50 };
    const view = new DataView(data.buffer, data.byteOffset);
    const [boost, rocket, left, right, forward, back] = Array.from({ length: 6 }, (_, i) => view.getInt32(INF.keys + i * 4, true));
    return { boost, rocket, left, right, forward, back };
  }
}
