// The page of the port: keys, settings, touch, controller, focus and where its buttons lie, each in a window of its own.
//   quiet-audio node tools/check-page.mjs [chromium|firefox|webkit] [part...]
// DIST=folder for another build than dist/web. Pictures go to work/checks/page/.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, root } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const engine = process.argv[2] || 'chromium';
const wanted = process.argv.slice(3);
const server = process.env.GAME_URL ? { url: process.env.GAME_URL, close() {} } : await serve(join(root, process.env.DIST || 'dist/web'));
const browser = await launch(engine);
const pictures = join(root, 'work/checks/page');
mkdirSync(pictures, { recursive: true });
let failed = 0;

const PHONE = (width, height) => ({ viewport: { width, height }, hasTouch: true, ...(engine === 'firefox' ? {} : { isMobile: true }), deviceScaleFactor: 2 });
const GAMEPAD = () => {
  const pad = { index: 0, id: 'Check', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  window.pad = pad;
  navigator.getGamepads = () => (window.unplugged ? [null] : [pad]);
  window.padButton = (n, down) => { pad.buttons[n] = { pressed: down, value: down ? 1 : 0 }; };
};
const S = { TYPING: 1, FILM: 2, SKIP: 4, RACE: 8, LIGHTS: 16 };

const until = (page, test, arg, timeout = 30000) => page.waitForFunction(test, arg, { timeout });
const program = (page, name) => until(page, (n) => redcat.engine.program === n, name);
const typing = (page) => until(page, () => redcat.engine.state & 1);
const shot = (page, name) => page.screenshot({ path: join(pictures, `${engine}-${name}.png`) });
const race = (page) => page.evaluate(() => {
  const m = redcat.engine.module;
  const v = new Int32Array(m.HEAPU8.buffer, m._pc_race_state(), 35);
  return { x: v[0], y: v[1], speed: v[3], boosts: v[7], rockets: v[8], steps: v[33] };
});
/** The first race of a player that is not kept, once it may drive. */
async function openRace(page, edition = 'nl') {
  await page.evaluate(() => { redcat.settings.set('developer', true); redcat.openPanel(); });
  await page.locator('[data-dev=race]').selectOption('0:1');
  await page.locator('[data-go=race]').click();
  await program(page, 'rrr');
  await driving(page);
}
/** Until the menu listens: the first time it explains itself. */
async function menu(page) {
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(400);
    if (await page.evaluate(() => { const { engine } = redcat; if (engine.state & 6) redcat.skip(); return !(engine.state & 7) && engine.areas().length > 4; })) {
      await page.waitForTimeout(600); // a tap right after the end of the speech does nothing on purpose
      return;
    }
  }
  throw new Error('the menu does not come');
}
async function driving(page) {
  for (let i = 0; i < 80; i++) {
    const state = await page.evaluate(() => (redcat.engine.program === 'rrr' ? redcat.engine.state : 0));
    if (state & S.RACE && !(state & (S.LIGHTS | S.SKIP))) {
      const { steps } = await race(page);
      await page.waitForTimeout(250);
      if ((await race(page)).steps > steps) return;
    }
    if (state & S.SKIP) await page.evaluate(() => redcat.skip());
    await page.waitForTimeout(300);
  }
  throw new Error('the race does not start');
}
/** The port's visible buttons: outside the page, over each other or too small for a finger. */
const overlap = (page) => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('#corner button, #skip, #stick, #actions button')].filter((e) => e.offsetParent).map((e) => [e.id, e.getBoundingClientRect()]);
  const out = [];
  boxes.forEach(([a, r], i) => {
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`${a} is off the screen`);
    for (const [b, q] of boxes.slice(i + 1)) if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${a} over ${b}`);
    if (r.width < 44 || r.height < 44) out.push(`${a} is small (${r.width}x${r.height})`);
  });
  return out;
});
/** The port's visible buttons that lie over a button of the game. */
const covers = (page) => page.evaluate(() => {
  const { menu } = redcat.screen;
  const ratio = devicePixelRatio;
  const boxes = [...document.querySelectorAll('#corner button, #skip')].filter((e) => e.offsetParent).map((e) => [e.id, e.getBoundingClientRect()]);
  const out = [];
  const tall = innerHeight > innerWidth * 1.15; // upright there is room above the picture for all of them
  for (const [id, q] of boxes) if (tall && q.bottom > menu.y / ratio + 1 && q.top < (menu.y + menu.h) / ratio - 1) out.push(`${id} over the picture`);
  for (const a of redcat.engine.areas()) {
    const r = { left: (menu.x + (a.x1 * menu.w) / 640) / ratio, right: (menu.x + (a.x2 * menu.w) / 640) / ratio, top: (menu.y + (a.y1 * menu.h) / 480) / ratio, bottom: (menu.y + (a.y2 * menu.h) / 480) / ratio };
    for (const [id, q] of boxes) if (r.left < q.right - 1 && q.left < r.right - 1 && r.top < q.bottom - 1 && q.top < r.bottom - 1) out.push(`${id} over key ${a.key}`);
  }
  return out;
});

const padOf = (page) => ({
  async button(n, wait = 250) {
    await page.evaluate((n) => padButton(n, true), n);
    await page.waitForTimeout(110);
    await page.evaluate((n) => padButton(n, false), n);
    await page.waitForTimeout(wait);
  },
  axes: (...a) => page.evaluate((a) => { a.forEach((v, i) => { pad.axes[i] = v; }); }, a),
});

const parts = {
  async keys(check) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    let page = await openGame(browser, server.url, '?edition=nl', { context });
    await until(page, () => redcat.engine.state & 2);
    await page.waitForTimeout(400);
    check(await page.locator('#skip').isVisible(), 'the film has a skip button');
    // The sound has played for a while; a pause and going on must not freeze the page.
    await page.keyboard.press('Shift');
    await page.waitForTimeout(3000);
    const frozen = await page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
      redcat.openPanel(); await wait(400);
      const from = performance.now(); redcat.panel.close(); await wait(20);
      const took = performance.now() - from; await wait(300);
      return [Math.round(took), redcat.engine.audio.context?.state];
    });
    check(frozen[0] < 500 && frozen[1] === 'running', `going on after a pause takes ${frozen[0]} ms, the sound is ${frozen[1]}`);
    check(await page.evaluate(() => { const free = (o) => dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...o })); return free({ code: 'F4', key: 'F4', altKey: true }) && !free({ code: 'F4', key: 'F4' }); }), 'Alt+F4 stays with the system');
    await page.evaluate(() => redcat.settings.set('skipButton', false));
    await page.waitForTimeout(200);
    check(!(await page.locator('#skip').isVisible()), 'the skip button can be off');
    await page.keyboard.press('e', { delay: 90 });
    await typing(page);
    check(true, 'E skips without the button');
    await page.keyboard.type('Eva-P', { delay: 130 });
    await page.keyboard.press('Enter', { delay: 90 });
    await page.waitForTimeout(1500);
    const name = () => page.evaluate(() => { const b = redcat.engine.saves.get('RRRIO.INF'); return String.fromCharCode(...b.subarray(0x68, 0x80)).split('\0')[0]; });
    check((await name()) === 'Eva-P', `letters with a meaning elsewhere are letters in a name: ${await name()}`);
    await page.keyboard.press('F9');
    check(!(await page.locator('#corner').isVisible()), 'F9 hides the buttons');
    await page.evaluate(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'F9', key: 'F9', repeat: true })));
    check(!(await page.locator('#corner').isVisible()), 'a held F9 does nothing more');
    await page.keyboard.press('F9');
    check(await page.locator('#gear').isVisible(), 'F9 shows them again');
    // an answer typed faster than the game moves its buttons
    await page.evaluate(() => { redcat.settings.set('developer', true); redcat.openPanel(); });
    await page.locator('[data-dev=groep]').selectOption('6');
    await page.locator('[data-go=exercise]').click();
    await program(page, 'reken');
    for (let i = 0; i < 20; i++) { await page.waitForTimeout(300); await page.evaluate(() => { if (redcat.engine.state & 4) redcat.skip(); }); }
    const typed = async () => page.evaluate(() => { const m = redcat.engine.module; return [...new Int32Array(m.HEAPU8.buffer, m._pc_exercise_state(), 4)]; });
    const [, , , none] = await typed();
    await page.keyboard.press('1', { delay: 15 });
    await page.keyboard.press('2', { delay: 15 });
    await page.waitForTimeout(900);
    const [which, answer, , two] = await typed();
    check(which !== 1 || String(answer).length < 2 || (none === 0 && two === 2), `two digits typed at once are both there (${which} ${answer} ${none} ${two})`);
    await openRace(page);
    await page.evaluate(() => { redcat.skippedAt = performance.now(); redcat.engine.skip(); });
    await page.waitForTimeout(600);
    check(await page.evaluate(() => redcat.engine.program === 'rrr' && Boolean(redcat.engine.state & 8)), 'a skip that comes too late does not stop the race');
    const from = await race(page);
    await page.keyboard.down('ArrowRight');
    await page.waitForTimeout(1500);
    const to = await race(page);
    check(to.x - from.x > 60, `the arrow drives: ${from.x} -> ${to.x}`);
    // Focus gone with the key down: the race waits, and the key is up when it goes on.
    const focus = (on) => page.evaluate((on) => { document.hasFocus = () => on; window.dispatchEvent(new Event(on ? 'focus' : 'blur')); }, on);
    await focus(false);
    await page.waitForTimeout(200);
    const left = await race(page);
    await page.waitForTimeout(600);
    check((await race(page)).steps === left.steps, 'without the focus the race stands still');
    await focus(true);
    await page.waitForTimeout(2500);
    const slowed = await race(page);
    check(slowed.steps > left.steps && Math.abs(slowed.speed) < Math.abs(to.speed) / 2 + 1, `and the arrow is not stuck: speed ${to.speed} -> ${slowed.speed}`);
    await page.keyboard.up('ArrowRight');
    await page.keyboard.press('Enter', { delay: 120 });
    await page.waitForTimeout(300);
    check((await race(page)).boosts === from.boosts - 1, 'Enter uses a boost');
    await page.keyboard.press('ShiftRight', { delay: 120 });
    await page.waitForTimeout(300);
    check((await race(page)).rockets === from.rockets - 1, 'the right Shift fires a rocket');
    await page.keyboard.press('p');
    await page.waitForTimeout(200);
    const still = (await race(page)).steps;
    await shot(page, 'pause');
    await page.waitForTimeout(400);
    check((await race(page)).steps === still && await page.locator('#paused').isVisible(), 'P pauses');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    check((await race(page)).steps > still, 'and Enter on "go on" goes on');
    await page.close();
    page = await openGame(browser, server.url, '?edition=nl&nointro', { context });
    await page.waitForTimeout(2500);
    check((await name()) === 'Eva-P' && !(await page.evaluate(() => redcat.settings.get('skipButton'))), 'the player and the settings are there after a restart');
    return [page];
  },

  async settings(check) {
    const context = await browser.newContext({ viewport: { width: 1000, height: 700 } });
    let page = await openGame(browser, server.url, '?edition=nl&nointro', { context });
    await page.waitForTimeout(1500);
    await openRace(page);
    await page.click('#gear');
    await page.waitForTimeout(150);
    const { steps } = await race(page);
    await page.waitForTimeout(400);
    check((await race(page)).steps === steps, 'the race stands still while the settings are open');
    for (const mode of ['sharp', 'whole', 'smooth']) {
      await page.selectOption('[data-key=picture]', mode).catch(() => check(false, `there is no picture setting ${mode}`));
      await page.waitForTimeout(250);
      check(await page.evaluate((m) => redcat.screen.mode === m, mode), `picture: ${mode}`);
      await page.locator('#settings').evaluate((e) => { e.style.opacity = 0; });
      await shot(page, `picture-${mode}`);
      await page.locator('#settings').evaluate((e) => { e.style.opacity = ''; });
    }
    await page.check('[data-key=fps]');
    await page.locator('[data-key=volume]').fill('40');
    await page.locator('[data-key=pointer]').fill('150');
    await shot(page, 'settings');
    await page.click('[data-do=close]');
    await page.waitForTimeout(1300);
    const fps = await page.locator('#fps').textContent();
    check(/^\d+ FPS$/.test(fps), `the counter: ${fps}`);
    check((await race(page)).steps > steps, 'the race goes on after closing');
    await page.click('#mute');
    check(await page.evaluate(() => redcat.settings.get('mute')), 'the mute button');
    await page.close();
    page = await openGame(browser, server.url, '?edition=nl&nointro', { context });
    check(await page.evaluate(() => ['picture', 'fps', 'volume', 'pointer', 'mute'].map((k) => redcat.settings.get(k)).join()) === 'smooth,true,40,150,true', 'the settings are kept');
    // The other edition from the panel: its own menu and its own players.
    await page.evaluate(() => redcat.openPanel());
    await Promise.all([page.waitForNavigation(), page.selectOption('#edition', 'de')]);
    await until(page, () => window.redcat?.engine?.program);
    check(await page.evaluate(() => redcat.edition.id === 'de' && document.documentElement.lang === 'de'), 'German from the settings');
    check((await page.evaluate(() => redcat.engine.saves.has('RRRIO.INF'))) === false, 'with players of its own');
    return [page];
  },

  async touch(check) {
    const context = await browser.newContext(PHONE(844, 390));
    const page = await openGame(browser, server.url, '?edition=nl', { context });
    await until(page, () => redcat.engine.state & 2);
    await page.waitForTimeout(500);
    await page.touchscreen.tap(420, 200);
    await typing(page);
    check(true, 'one tap skips the film');
    await page.waitForTimeout(300);
    const letter = async (c) => { await page.locator('#name-keyboard button', { hasText: new RegExp(`^${c}$`) }).first().tap(); await page.waitForTimeout(150); };
    await letter('T'); await letter('o'); await letter('m');
    await shot(page, 'touch-name');
    await page.locator('#name-keyboard .main').tap();
    await page.waitForTimeout(1500);
    const saved = await page.evaluate(() => String.fromCharCode(...redcat.engine.saves.get('RRRIO.INF').subarray(0x68, 0x6c)).split('\0')[0]);
    check(saved === 'Tom', `a name with the letters on the screen: ${saved}`);
    // The game's own screen for the keys, without a keyboard.
    await menu(page);
    const [px, py] = await page.evaluate(() => { const { menu } = redcat.screen; const a = redcat.engine.areas().find((x) => x.key === 0x30); return [(menu.x + ((a.x1 + a.x2) / 2 * menu.w) / 640) / devicePixelRatio, (menu.y + ((a.y1 + a.y2) / 2 * menu.h) / 480) / devicePixelRatio]; });
    await page.touchscreen.tap(px, py);
    await until(page, () => redcat.engine.state & 32, null, 5000).catch(() => shot(page, 'touch-stuck'));
    await page.waitForTimeout(200);
    await shot(page, 'touch-keys');
    check((await page.locator('#skip').textContent()) === 'Annuleren', 'the screen for the keys can be left');
    await page.locator('#skip').tap();
    await until(page, () => redcat.engine.state & 128);
    await page.touchscreen.tap(420, 200);
    await page.waitForTimeout(1200);
    check(await page.evaluate(() => !(redcat.engine.state & 224)), 'and a tap is the Enter it asks for');
    await openRace(page);
    await page.evaluate(() => redcat.use('touch'));
    await page.waitForTimeout(300);
    const finger = (type, x, y, id = 7, target = '#stick') => page.evaluate(([type, x, y, id, target]) => {
      const element = document.querySelector(target);
      const box = element.getBoundingClientRect();
      element.setPointerCapture = () => {};
      element.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 7, bubbles: true, cancelable: true, clientX: box.left + box.width * x, clientY: box.top + box.height * y }));
    }, [type, x, y, id, target]);
    const from = await race(page);
    await finger('pointerdown', 0.98, 0.5);
    await page.waitForTimeout(1500);
    const right = await race(page);
    check(right.x - from.x > 60, `the stick drives to the right: ${from.x} -> ${right.x}`);
    for (const id of ['boost', 'rocket', 'horn']) {
      await finger('pointerdown', 0.5, 0.5, 8, `#${id}`);
      await page.waitForTimeout(140);
      await finger('pointerup', 0.5, 0.5, 8, `#${id}`);
      await page.waitForTimeout(140);
    }
    const used = await race(page);
    check(used.boosts === from.boosts - 1 && used.rockets === from.rockets - 1, 'boost and rocket with a second finger while driving');
    await shot(page, 'touch-landscape');
    await finger('pointerup', 0.98, 0.5);
    check(await page.evaluate(() => redcat.drives.size === 0), 'and all is let go');
    check(!(await overlap(page)).length, `the buttons in landscape: ${await overlap(page)}`);
    const three = () => page.evaluate(() => {
      const canvas = document.getElementById('canvas');
      for (const type of ['pointerdown', 'pointerup']) for (let i = 1; i < 4; i++) canvas.dispatchEvent(new PointerEvent(type, { pointerId: 20 + i, pointerType: 'touch', bubbles: true, clientX: 200 * i, clientY: 100 }));
    });
    await three();
    await page.waitForTimeout(200);
    check(!(await page.locator('#stick').isVisible()), 'three fingers hide the buttons');
    await three();
    await page.waitForTimeout(200);
    check(await page.locator('#stick').isVisible(), 'and bring them back');
    for (const [name, width, height] of [['portrait', 390, 844], ['small', 320, 568], ['tablet', 768, 1024]]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(500);
      check(!(await overlap(page)).length, `the buttons, ${name}: ${await overlap(page)}`);
      const { track, bottom } = await page.evaluate(() => { const { race } = redcat.screen; return { track: race.track, bottom: race.bottom }; });
      check(track && track.w === width * 2, `the track has the whole width, ${name}: ${track?.w} of ${width * 2}, instruments at ${bottom?.y}`);
      await shot(page, `touch-${name}`);
    }
    await page.locator('#pause').tap();
    await page.waitForTimeout(200);
    check(await page.locator('#paused').isVisible(), 'the pause button');
    await page.locator('[data-do=stop]').tap();
    await program(page, 'rrrmenu');
    check(true, 'and from there to the menu');
    return [page];
  },

  async places(check) {
    // At 4:3, wide and portrait no button of the port lies over one of the game, in both menus.
    const pages = [];
    for (const [name, options] of [['4:3', { viewport: { width: 1024, height: 768 } }], ['5:4', { viewport: { width: 900, height: 720 } }], ['wide', { viewport: { width: 1280, height: 720 } }], ['portrait', PHONE(390, 844)], ['phone', PHONE(844, 390)]]) {
      for (const edition of ['nl', 'de']) {
        const page = await openGame(browser, server.url, `?edition=${edition}&nointro`, options);
        await page.waitForTimeout(1500);
        if (edition === 'de') await page.evaluate(() => redcat.engine.press(28));
        await typing(page);
        await page.keyboard.type('Pip', { delay: 130 });
        await page.keyboard.press('Enter', { delay: 90 });
        await menu(page);
        const areas = await page.evaluate(() => redcat.engine.areas().length);
        const over = [...await covers(page), ...await overlap(page)];
        check(areas > 4 && !over.length, `${name}, ${edition}: ${areas} buttons of the game, ${over.length ? over.join(', ') : 'none covered'}`);
        await shot(page, `places-${name.replace(':', '')}-${edition}`);
        pages.push(page);
      }
    }
    return pages;
  },

  async controller(check) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' });
    await context.addInitScript(GAMEPAD);
    let page = await openGame(browser, server.url, '', { context, chooser: true });
    const { button, axes } = { button: (...a) => padOf(page).button(...a), axes: (...a) => padOf(page).axes(...a) };
    await page.locator('#chooser button').first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(900);
    check((await page.evaluate(() => document.activeElement.lang)) === 'de', 'a German browser starts at the German sign');
    await button(14); // to the left: Dutch
    await page.waitForTimeout(400);
    check((await page.evaluate(() => document.activeElement.lang)) === 'nl', 'the D-pad goes to the other sign');
    await button(0, 1200);
    if (await page.locator('#chooser').isVisible()) await button(0);
    await until(page, () => window.redcat?.panel && redcat.engine.state & 2, null, 60000);
    check(true, 'A chooses it');
    await page.waitForTimeout(400);
    await button(2);
    await typing(page);
    check(true, 'X skips the film');
    await page.waitForTimeout(400);
    check(await page.locator('#name-keyboard').isVisible(), 'there are letters for a name');
    await button(0); await button(15); await button(0); await button(0); await button(2);
    await shot(page, 'controller-name');
    await button(9, 500);
    await menu(page);
    const name = () => page.evaluate(() => String.fromCharCode(...(redcat.engine.saves.get('RRRIO.INF') || new Uint8Array(200)).subarray(0x68, 0x78)).split('\0')[0]);
    check((await name()) === 'Ab', `the name: ${await name()}`);
    // The groep question and then the menu.
    const areas = () => page.evaluate(() => redcat.engine.areas().map((a) => a.key).join());
    const at = () => page.evaluate(() => redcat.engine.pointerAt.join());
    const before = await at();
    await button(13); await button(13);
    check((await at()) !== before, `the D-pad jumps from button to button: ${before} -> ${await at()}`);
    await axes(0, 0, 0.9, 0.9);
    const p0 = (await at()).split(',').map(Number);
    await page.waitForTimeout(400);
    const p1 = (await at()).split(',').map(Number);
    await axes(0, 0, 0, 0);
    check(p1[0] > p0[0] && p1[1] >= p0[1], `the right stick moves the pointer: ${p0} -> ${p1}`);
    // Bediening with the pointer and A, and back with B. Its key is B.
    const aim = async (key) => page.evaluate((k) => { const a = redcat.engine.areas().find((x) => x.key === k); if (a) redcat.engine.pointer((a.x1 + a.x2) >> 1, (a.y1 + a.y2) >> 1); return Boolean(a); }, key);
    const main = await areas();
    check(await aim(0x30), `the menu: ${main}`);
    const asks = (bit) => until(page, (b) => redcat.engine.state & b, bit, 6000).then(() => true, () => false);
    await button(0, 700);
    check(await asks(64), 'Bediening with A: the game wants to know the joystick');
    await shot(page, 'controller-joystick');
    await button(0, 500);                                               // the middle
    for (const d of [-1, 1]) { await axes(d, d); await page.waitForTimeout(150); await button(0, 500); await axes(0, 0); await page.waitForTimeout(150); }
    await button(1, 500);                                               // B: a rocket, A: a boost
    await button(0, 500);
    check(await asks(128), 'it is set with the stick, A and B');
    await shot(page, 'controller-joystick-set');
    await button(0, 1200);
    check((await areas()) === main && !(await page.evaluate(() => redcat.engine.state & 224)), 'and A goes on where the game asks for Enter');
    await button(9);
    check(await page.locator('#settings').isVisible(), 'Start opens the settings in the menu');
    const focus = () => page.evaluate(() => document.activeElement.id || document.activeElement.dataset.key || document.activeElement.dataset.do || document.activeElement.tagName);
    const order = [await focus()];
    for (let i = 0; i < 5; i++) { await button(13); order.push(await focus()); }
    check(new Set(order).size >= 5, `the D-pad moves there: ${order}`);
    const volume = await page.evaluate(() => redcat.settings.get('volume'));
    for (let i = 0; i < 12 && (await focus()) !== 'volume'; i++) await button(12);
    await button(14);
    check((await page.evaluate(() => redcat.settings.get('volume'))) !== volume, `left and right change a value: ${volume} -> ${await page.evaluate(() => redcat.settings.get('volume'))}`);
    await shot(page, 'controller-settings');
    await button(1);
    check(!(await page.locator('#settings').isVisible()), 'B closes them');
    // The race, from the game's own menu.
    check(await aim(0x1f), 'Start in the menu');
    await button(0, 1500);
    for (let i = 0; i < 40 && (await page.evaluate(() => redcat.engine.program)) !== 'rrr'; i++) { await button(2, 700); }
    await driving(page);
    check(await page.evaluate(() => redcat.engine.joystickChosen), 'the joystick is chosen');
    const armed = await race(page);
    await axes(1, 0);
    await page.waitForTimeout(1500);
    const there = await race(page);
    await axes(0, 0);
    check(there.x - armed.x > 60, `the race reads the joystick: ${armed.x} -> ${there.x}`);
    if (armed.boosts > 0) { await button(0, 400); const r = await race(page); check(r.boosts === armed.boosts - 1 && r.rockets === armed.rockets, 'A boosts as set'); }
    if (armed.rockets > 0) { await button(1, 400); const r = await race(page); check(r.rockets === armed.rockets - 1, 'B fires as set'); }
    await page.close();
    page = await openGame(browser, server.url, '?edition=nl&nointro', { context });
    await page.waitForTimeout(2500);
    check((await name()) === 'Ab', 'the player is there after a restart');
    return [page];
  },

  async controllerRace(check) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await context.addInitScript(GAMEPAD);
    const page = await openGame(browser, server.url, '?edition=nl&nointro', { context });
    const { button, axes } = padOf(page);
    await page.waitForTimeout(1500);
    await openRace(page);
    const from = await race(page);
    await axes(1, 0);
    await page.waitForTimeout(1500);
    const right = await race(page);
    check(right.x - from.x > 60, `the stick drives: ${from.x} -> ${right.x}`);
    await axes(0, 0);
    await page.evaluate(() => padButton(13, true));
    await page.waitForTimeout(1200);
    const down = await race(page);
    await page.evaluate(() => padButton(13, false));
    check(down.y - right.y > 5, `and the D-pad: ${right.y} -> ${down.y}`);
    if (from.boosts) { await button(7); check((await race(page)).boosts === from.boosts - 1, 'the right trigger boosts'); }
    if (from.rockets) { await button(6); check((await race(page)).rockets === from.rockets - 1, 'the left trigger fires'); }
    await button(3);
    await button(9);
    check(await page.locator('#paused').isVisible(), 'Start pauses');
    await button(9);
    check(!(await page.locator('#paused').isVisible()), 'and goes on');
    await button(10);
    check(await page.locator('#settings').isVisible(), 'L3 opens the settings');
    await button(1);
    await button(11);
    check(!(await page.locator('#corner').isVisible()), 'R3 hides the buttons of the port');
    await button(11);
    check(await page.locator('#corner').isVisible(), 'and brings them back');
    await axes(1, 0);
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.unplugged = true; });
    await page.waitForTimeout(400);
    check(await page.locator('#paused').isVisible() && await page.evaluate(() => redcat.drives.size === 0), 'a controller that goes away pauses the race and lets go');
    await page.evaluate(() => { window.unplugged = false; });
    await axes(0, 0);
    await button(9);
    await button(9);
    if (await page.locator('#paused').isVisible()) await button(9);
    await button(8);
    await button(0, 800);
    await program(page, 'rrrmenu');
    check(true, 'Back and A leave the race');
    return [page];
  },
};

await Promise.all(Object.entries(parts).filter(([name]) => !wanted.length || wanted.includes(name)).map(async ([name, run]) => {
  const lines = [];
  const check = (ok, what) => { lines.push(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failed++; };
  try {
    for (const page of await run(check)) check(!page.problems.length, `no errors ${page.problems.slice(0, 4).join('\n')}`);
  } catch (error) {
    check(false, String(error.stack || error).split('\n').slice(0, 6).join('\n'));
  }
  console.log(`${engine} ${name}\n  ${lines.join('\n  ')}`);
}));
await browser.close();
server.close();
console.log(failed ? `${failed} FAILED` : 'all right');
process.exit(failed ? 1 : 0);
