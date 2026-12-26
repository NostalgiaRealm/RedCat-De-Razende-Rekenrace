// What the player chose in the port's own settings. The game's own options are in its own files (saves.js).
import { MODES } from './engine/screen.js';

const KEY = 'redcatrekenrace:settings';
const DEFAULTS = {
  picture: 'sharp', fps: false, fullscreen: false, volume: 100, mute: false,
  touch: 'auto', deadzone: 20, pointer: 100, skipButton: true, developer: false, edition: null,
};
const isValid = {
  picture: (v) => MODES.includes(v),
  touch: (v) => ['auto', 'on', 'off'].includes(v),
  volume: (v) => v >= 0 && v <= 100,
  deadzone: (v) => v >= 0 && v <= 50,
  pointer: (v) => v >= 25 && v <= 200,
};

export class Settings {
  constructor() {
    this.values = { ...DEFAULTS };
    this.listeners = new Set();
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const key of Object.keys(DEFAULTS)) {
        const v = saved[key];
        const plain = DEFAULTS[key] === null ? typeof v === 'string' : typeof v === typeof DEFAULTS[key];
        if (plain && (!isValid[key] || isValid[key](v))) this.values[key] = v;
      }
    } catch { /* no storage: this session only */ }
  }

  get(key) { return this.values[key]; }

  set(key, value) {
    if (this.values[key] === value) return;
    this.values[key] = value;
    try {
      localStorage.setItem(KEY, JSON.stringify(this.values));
    } catch { /* as above */ }
    for (const listener of this.listeners) listener(key, value);
  }
}
