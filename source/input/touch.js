// The controls on the screen. bindHold comes from RedCat SuperKarts and A2 Racer 4 (source/input/touch.js there).
export function axisDeadzone(value, deadzone) {
  if (!Number.isFinite(value)) return 0;
  const size = Math.min(1, Math.abs(value));
  return size <= deadzone ? 0 : (Math.sign(value) * (size - deadzone)) / (1 - deadzone);
}

/** The game knows eight directions: { left, right, forward, back } for a stick at x, y (y down), or nothing near its middle. */
export function directions(x, y, deadzone = 0.3) {
  const size = Math.hypot(x, y);
  if (size <= deadzone) return {};
  const least = Math.sin(Math.PI / 8) * size;     // each direction has an eighth of the circle
  return { left: x < -least, right: x > least, forward: y < -least, back: y > least };
}

/** press(true) at the first finger on it, press(false) when the last one is gone. */
export function bindHold(element, press) {
  const fingers = new Set();
  const end = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size) return;
    element.classList.remove('held');
    press(false);
  };
  element.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (fingers.size === 0) {
      element.classList.add('held');
      press(true);
    }
    fingers.add(e.pointerId);
    element.setPointerCapture(e.pointerId);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) element.addEventListener(type, end);
  element.addEventListener('contextmenu', (e) => e.preventDefault());
  return () => {
    if (!fingers.size) return;
    fingers.clear();
    element.classList.remove('held');
    press(false);
  };
}

/** A stick under the thumb: the car goes where it points. */
export class Stick {
  /** moved(x, y): from -1 to 1. */
  constructor(element, moved) {
    this.element = element;
    this.moved = moved;
    this.finger = null;
    element.addEventListener('pointerdown', (e) => {
      if (this.finger !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      e.preventDefault();
      this.finger = e.pointerId;
      element.setPointerCapture(e.pointerId);
      this.follow(e);
    });
    element.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.finger) return;
      e.preventDefault();
      this.follow(e);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      element.addEventListener(type, (e) => { if (e.pointerId === this.finger) this.release(); });
    }
    element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  follow(e) {
    const { left, top, width, height } = this.element.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 2 - 1;
    const y = ((e.clientY - top) / height) * 2 - 1;
    const size = Math.max(1, Math.hypot(x, y));
    this.set(x / size, y / size);
  }

  set(x, y) {
    this.element.style.setProperty('--x', x);
    this.element.style.setProperty('--y', y);
    this.element.classList.toggle('held', this.finger !== null);
    this.moved(x, y);
  }

  release() {
    if (this.finger === null) return;
    this.finger = null;
    this.set(0, 0);
  }
}
