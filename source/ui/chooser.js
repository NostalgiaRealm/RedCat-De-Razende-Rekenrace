// Before the game: which edition. The start of the first track, with a wooden sign for each language; RedCat looks at
// the sign that is chosen now and drives to it. Ground, signs, letters, RedCat and the sounds are the game's own
// (tools/make-chooser-art.py). Added by the port: the originals were two discs.
// Mouse, touch, keyboard (arrows, Enter) and controller all work.
import { loadImage } from '../fetch-retry.js';

const ART = 'assets/chooser/';
const CELL = { w: 100, h: 70, x: 50, y: 41 };           // one of RedCat's 32 pictures, and its middle
const DUST = { w: 70, h: 36, x: 33, y: 23, n: 4 };
const GROUND = { x: 655, y: 560 };                      // the middle of the start in ground.webp
const SPEED = 230;                                      // pixels of the game in a second, as RedCat drives

const picture = (name) => new Promise((resolve) => {
  const im = new Image();
  im.onload = () => resolve(im);
  loadImage(im, `${ART}${name}.webp`, () => resolve(null)); // without it there is still a button with the words
});
// The pictures go round against the clock: 0 up, 8 left, 16 down, 24 right.
const heading = (dx, dy) => (Math.round((Math.atan2(-dx, -dy) / Math.PI) * 16) + 32) % 32;

export function choose(root, editions, settings) {
  return new Promise((resolve) => {
    root.hidden = false;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'Nederlands / Deutsch');
    root.innerHTML = '<canvas aria-hidden="true"></canvas>';
    const canvas = root.firstChild;
    const g = canvas.getContext('2d');
    const buttons = editions.map((edition) => {
      const b = document.createElement('button');
      b.lang = edition.id;
      b.setAttribute('aria-label', `${edition.label}: ${edition.title}`);
      b.dataset.edition = edition.id;
      root.append(b);
      return b;
    });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const art = {};
    let ready = false;
    let zoom = 1;
    let signs = [];
    let focus = 0;
    let done = false;
    let drive = null;                                   // { from, to, at }
    const cat = { x: 0, y: 0, turn: 0 };
    const start = { x: 0, y: 58 };
    let over = false;

    const layout = () => {
      const ratio = devicePixelRatio || 1;
      const w = Math.max(1, Math.round(root.clientWidth * ratio));
      const h = Math.max(1, Math.round(root.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      zoom = Math.max(1, Math.floor(Math.min(w / 312, h / 236)));
      const wide = w / zoom;
      const apart = Math.min(125, wide / 4);
      signs = editions.map((edition, i) => {
        const board = art[edition.id];
        const title = art[`${edition.id}-title`];
        const x = (i - (editions.length - 1) / 2) * 2 * apart;
        const s = { x, y: -34, board, title, w: board?.width || 90, h: board?.height || 60 };
        // the button covers the sign and its title
        const bw = Math.min(2 * apart, Math.max(s.w, title?.width || 0) + 8);
        const top = s.y - s.h - 4;
        const height = s.h + 4 + 48;
        Object.assign(buttons[i].style, {
          left: `${(w / 2 + (x - bw / 2) * zoom) / ratio}px`, top: `${(h / 2 + top * zoom) / ratio}px`,
          width: `${(bw * zoom) / ratio}px`, height: `${(height * zoom) / ratio}px`,
        });
        buttons[i].textContent = board ? '' : edition.label;
        return s;
      });
    };

    const draw = (now) => {
      if (over) return;
      layout();
      const { width: w, height: h } = canvas;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingEnabled = false;
      if (art.ground) {
        // where the window shows more than the picture has, its sand goes on
        g.fillStyle = '#c88a0a';
        g.fillRect(0, 0, w, h);
      }
      const ox = Math.round(w / 2 / zoom);
      const oy = Math.round(h / 2 / zoom);
      g.setTransform(zoom, 0, 0, zoom, 0, 0);
      const { ground } = art;
      if (ground) {
        // a window wider or higher than the picture: mirrored at its edges
        const [gx, gy] = [ox - GROUND.x, oy - GROUND.y];
        for (let ty = -1; ty <= 1; ty++) for (let tx = -1; tx <= 1; tx++) {
          const [x, y] = [gx + tx * ground.width, gy + ty * ground.height];
          if (x > w / zoom || y > h / zoom || x + ground.width < 0 || y + ground.height < 0) continue;
          g.save();
          g.translate(x + (tx ? ground.width : 0), y + (ty ? ground.height : 0));
          g.scale(tx ? -1 : 1, ty ? -1 : 1);
          g.drawImage(ground, 0, 0);
          g.restore();
        }
      }
      g.translate(ox, oy);

      let want = heading(signs[focus].x - cat.x, signs[focus].y - cat.y);
      if (drive) {
        const t = Math.min(1, (now - drive.at) / drive.ms);
        const ease = t * t * (3 - 2 * t);
        cat.x = drive.from.x + (drive.to.x - drive.from.x) * ease;
        cat.y = drive.from.y + (drive.to.y - drive.from.y) * ease;
        want = t < 0.97 ? heading(drive.to.x - drive.from.x, drive.to.y - drive.from.y) : 16;
        if (t >= 1 && !drive.there) { drive.there = true; drive.arrived(); }
      }
      const step = ((want - cat.turn + 48) % 32) - 16;
      cat.turn = (cat.turn + Math.sign(step) * Math.min(Math.abs(step), 0.5) + 32) % 32;

      const things = signs.map((s, i) => ({ y: s.y, draw() {
        const hop = i === focus && !done && !still ? Math.round(Math.abs(Math.sin(now / 260)) * 3) : 0;
        if (i === focus) {
          g.fillStyle = '#5a2c0055';
          g.beginPath();
          g.ellipse(s.x, s.y - 1, s.w / 2.4, 7, 0, 0, 7);
          g.fill();
        }
        if (s.board) g.drawImage(s.board, Math.round(s.x - s.w / 2), Math.round(s.y - s.h - hop));
        if (s.title) {
          g.globalAlpha = i === focus ? 1 : 0.72;
          g.drawImage(s.title, Math.round(s.x - s.title.width / 2), Math.round(s.y + 6));
          g.globalAlpha = 1;
        }
      } }));
      things.push({ y: cat.y + 12, draw() {
        if (drive && !drive.there && art.dust) {
          for (let k = 1; k <= 3; k++) {
            const t = Math.max(0, (now - drive.at - k * 70) / drive.ms);
            const e = t * t * (3 - 2 * t);
            const f = (Math.floor(now / 80) + k) % DUST.n;
            g.drawImage(art.dust, f * DUST.w, 0, DUST.w, DUST.h, Math.round(drive.from.x + (drive.to.x - drive.from.x) * e - DUST.x), Math.round(drive.from.y + (drive.to.y - drive.from.y) * e - DUST.y + 14), DUST.w, DUST.h);
          }
        }
        if (art.redcat) g.drawImage(art.redcat, (Math.round(cat.turn) % 32) * CELL.w, 0, CELL.w, CELL.h, Math.round(cat.x - CELL.x), Math.round(cat.y - CELL.y), CELL.w, CELL.h);
      } });
      if (ready) things.sort((a, b) => a.y - b.y).forEach((one) => one.draw());
      requestAnimationFrame(draw);
    };

    const setFocus = (i) => {
      if (done) return;
      focus = (i + buttons.length) % buttons.length;
      buttons[focus].focus({ preventScroll: true });
    };
    const sound = (name) => {
      if (settings.get('mute')) return;
      const a = new Audio(`${ART}${name}.wav`);
      a.volume = Math.max(0, Math.min(1, (settings.get('volume') ?? 100) / 100)) * 0.7;
      a.play().catch(() => {});
    };
    const finish = (i) => {
      if (over) return;
      over = true;
      root.onkeydown = null;
      removeEventListener('resize', layout);
      root.hidden = true;
      root.replaceChildren();
      resolve(editions[i]);
    };
    const pick = (i) => {
      if (done) { finish(focus); return; }              // a second press: at once
      setFocus(i);
      done = true;
      if (still || !ready) { finish(i); return; }
      sound('drive');
      const s = signs[i];
      const to = { x: s.x * 0.62, y: s.y + 30 };
      const from = { x: cat.x, y: cat.y };
      drive = { from, to, at: performance.now(), ms: Math.max(550, (Math.hypot(to.x - from.x, to.y - from.y) / SPEED) * 1000), arrived: () => { sound('yiha'); setTimeout(() => finish(i), 700); } };
      setTimeout(() => finish(i), 3000);                // also when the page draws nothing, in the background
    };
    // Only a mouse that moved counts, not one that lay where a sign appears.
    let mouse = null;
    buttons.forEach((b, i) => {
      b.addEventListener('click', () => pick(i));
      b.addEventListener('focus', () => { if (!done) focus = i; });
      b.addEventListener('pointermove', (e) => {
        const was = mouse;
        mouse = [e.clientX, e.clientY];
        if (was && (was[0] !== mouse[0] || was[1] !== mouse[1])) setFocus(i);
      });
    });
    root.onkeydown = (e) => {
      if (['ArrowLeft', 'ArrowUp'].includes(e.key)) setFocus(focus - 1);
      else if (['ArrowRight', 'ArrowDown'].includes(e.key)) setFocus(focus + 1);
      else return;
      e.preventDefault();
    };
    // Only what is newly pressed counts, so that nothing held from before chooses.
    let was = { step: 0, a: true };
    const poll = () => {
      if (over) return;
      let pads = [];
      try { pads = [...(navigator.getGamepads?.() || [])].filter(Boolean); } catch { /* not allowed here */ }
      const now = { step: 0, a: false };
      for (const pad of pads) {
        const down = (n) => !!pad.buttons[n]?.pressed;
        const [x, y] = [pad.axes[0] || 0, pad.axes[1] || 0];
        now.step ||= down(14) || down(12) || x < -0.5 || y < -0.5 ? -1 : down(15) || down(13) || x > 0.5 || y > 0.5 ? 1 : 0;
        now.a ||= down(0) || down(9);
      }
      if (now.step && now.step !== was.step) setFocus(focus + now.step);
      if (now.a && !was.a) pick(focus);
      was = now;
      requestAnimationFrame(poll);
    };

    Object.assign(cat, start);
    layout();
    addEventListener('resize', layout);
    // chosen before, or else the browser's own language
    const mine = settings.get('edition') || document.documentElement.lang;
    setFocus(Math.max(0, editions.findIndex((e) => e.id === mine)));
    cat.turn = heading(signs[focus].x - cat.x, signs[focus].y - cat.y);
    const names = ['ground', 'redcat', 'dust', ...editions.flatMap((e) => [e.id, `${e.id}-title`])];
    Promise.all(names.map(async (name) => { art[name] = await picture(name); })).then(() => { ready = true; root.dataset.ready = ''; });
    requestAnimationFrame(draw);
    requestAnimationFrame(poll);
  });
}
