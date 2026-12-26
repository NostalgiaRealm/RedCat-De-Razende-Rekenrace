// The keyboard, as the scan codes of 1996. Letters go by what is on the key, so that S for "Start" is right on every
// keyboard; the rest by its place.
const PLACES = {
  Escape: 0x01, Backspace: 0x0e, Tab: 0x0f, Enter: 0x1c, NumpadEnter: 0x1c, ControlLeft: 0x1d, ControlRight: 0x1d, ShiftLeft: 0x2a,
  ShiftRight: 0x36, AltLeft: 0x38, AltRight: 0x38, Space: 0x39, CapsLock: 0x3a, F1: 0x3b, F2: 0x3c, F3: 0x3d, F4: 0x3e, F5: 0x3f,
  F6: 0x40, F7: 0x41, F8: 0x42, F10: 0x44, Home: 0x47, ArrowUp: 0x48, PageUp: 0x49, ArrowLeft: 0x4b, ArrowRight: 0x4d, End: 0x4f, ArrowDown: 0x50,
  PageDown: 0x51, Insert: 0x52, Delete: 0x53, Numpad7: 0x47, Numpad8: 0x48, Numpad9: 0x49, Numpad4: 0x4b, Numpad5: 0x4c, Numpad6: 0x4d,
  Numpad1: 0x4f, Numpad2: 0x50, Numpad3: 0x51, Numpad0: 0x52, NumpadDecimal: 0x53, NumpadSubtract: 0x4a, NumpadAdd: 0x4e, NumpadMultiply: 0x37,
  Minus: 0x0c, Equal: 0x0d, BracketLeft: 0x1a, BracketRight: 0x1b, Semicolon: 0x27, Quote: 0x28, Backquote: 0x29, Backslash: 0x2b,
  Comma: 0x33, Period: 0x34, Slash: 0x35,
};
const LETTERS = {};
[['1234567890', 0x02], ['QWERTYUIOP', 0x10], ['ASDFGHJKL', 0x1e], ['ZXCVBNM', 0x2c]].forEach(([row, first]) => [...row].forEach((c, i) => { LETTERS[c] = first + i; }));

export const SCAN = { ...PLACES, ...LETTERS };

/** What of the keys is in the code page of the game, 437. */
const CP437 = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»';
export function letterCode(letter) {
  const code = letter.codePointAt(0);
  if (code >= 0x20 && code < 0x7f) return code;
  if (letter === 'ß') return 0xe1;
  const at = CP437.indexOf(letter);
  return at < 0 ? 0 : 0x80 + at;
}

/** driving: the number keys steer, whatever Num Lock says; elsewhere they are digits for the sums. */
export function scanCode(e, driving = false) {
  if (e.code.startsWith('Numpad')) return !driving && /^[0-9]$/.test(e.key) ? LETTERS[e.key] : PLACES[e.code] || 0;
  if (PLACES[e.code] && !(e.key?.length === 1 && LETTERS[e.key.toUpperCase()])) return PLACES[e.code];
  const letter = LETTERS[(e.key || '').toUpperCase()];
  if (letter) return letter;
  const place = /^(?:Key|Digit)([A-Z0-9])$/.exec(e.code);
  return place ? LETTERS[place[1]] : 0;
}

export class Keyboard {
  /** handlers: key(scan, down), repeat(scan), letter(code), isTyping(), isDriving(), special(e): true when the page took it. */
  constructor(target, handlers) {
    this.held = new Map();
    target.addEventListener('keydown', (e) => {
      if (handlers.special(e)) {
        e.preventDefault();
        return;
      }
      if (e.metaKey || /^F(5|11|12)$/.test(e.code) || (e.altKey && e.code === 'F4')) return; // the system's own keys
      const scan = scanCode(e, handlers.isDriving());
      const typing = handlers.isTyping();
      if (typing && e.key && [...e.key].length === 1 && !e.ctrlKey) {
        const code = letterCode(e.key);
        if (code) handlers.letter(code);
        e.preventDefault();
        return;
      }
      if (!scan) return;
      e.preventDefault();
      if (e.repeat) {
        if (typing) handlers.repeat(scan);
        return;
      }
      this.held.set(e.code, scan);
      handlers.key(scan, true);
    });
    target.addEventListener('keyup', (e) => {
      const scan = this.held.get(e.code);
      if (!scan) return;
      this.held.delete(e.code);
      e.preventDefault();
      if (![...this.held.values()].includes(scan)) handlers.key(scan, false);
    });
  }

  clear() { this.held.clear(); }
}
