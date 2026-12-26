// Before the game: which edition.
import { t } from '../strings.js';

export function choose(root, editions) {
  return new Promise((resolve) => {
    root.hidden = false;
    root.replaceChildren(...editions.map((edition) => {
      const b = document.createElement('button');
      b.textContent = edition.label;
      b.addEventListener('click', () => { root.hidden = true; resolve(edition); });
      return b;
    }));
    root.firstElementChild.focus();
    void t;
  });
}
