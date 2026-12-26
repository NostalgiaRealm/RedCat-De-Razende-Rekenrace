// Letters on the screen for the name of a new player, for touch and controllers. They go into
// the game's own field, which also draws the name.
import { t } from '../strings.js';
import { letterCode } from '../input/keyboard.js';
import { moveFocus } from './focus.js';

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ...'0123456789', '-', "'", '.', 'É', 'Ä', 'Ö', 'Ü'];
const SMALL_ONLY = [...'èëïß'];	// code page 437 has no capitals of these

export class NameKeyboard {
  /** letter(code), enter(), erase(). */
  constructor(root, actions) {
    this.root = root;
    Object.assign(this, actions);
    this.small = false;
  }

  get isOpen() { return !this.root.hidden; }

  open(focus) {
    if (this.isOpen) return;
    const { root } = this;
    root.replaceChildren();
    root.setAttribute('aria-label', t('playerName'));
    const add = (text, label, action, wide) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = text;
      if (label) button.setAttribute('aria-label', label);
      if (wide) button.className = 'wide';
      button.addEventListener('click', action);
      root.append(button);
      return button;
    };
    this.keys = LETTERS.map((c) => add(c, null, () => {
      this.letter(letterCode(this.small ? c.toLowerCase() : c));
      if (!this.small) this.setSmall(true); // a name starts with a capital
    }));
    for (const c of SMALL_ONLY) add(c, null, () => this.letter(letterCode(c)));
    add('⇧', 'Shift', () => this.setSmall(!this.small));
    add('␣', t('space'), () => this.letter(0x20), true);
    add('⌫', t('erase'), () => this.erase(), true);
    add(t('done'), null, () => this.enter(), true).classList.add('main', 'widest');
    this.setSmall(false);
    root.hidden = false;
    if (focus) this.keys[0].focus();
  }

  close() {
    this.root.hidden = true;
  }

  setSmall(small) {
    this.small = small;
    this.keys.forEach((key, i) => { key.textContent = small ? LETTERS[i].toLowerCase() : LETTERS[i]; });
  }

  move(dx, dy) { moveFocus(this.root, dx, dy); }

  press() {
    if (this.root.contains(document.activeElement)) document.activeElement.click();
    else this.keys[0].focus();
  }
}
