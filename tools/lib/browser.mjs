// A browser for the checks. Run them through quiet-audio (AGENTS.md), so that nothing is heard.
import * as playwright from 'playwright';

export const root = new URL('../..', import.meta.url).pathname.replace(/%20/g, ' ').replace(/%2C/gi, ',');

const ARGS = {
  chromium: ['--use-gl=angle', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
};

export const launchOptions = (engine) => ({ args: ARGS[engine] || [], ...(engine === 'chromium' ? { channel: 'chromium' } : {}) });

export async function launch(engine = 'chromium', options = {}) {
  return playwright[engine].launch({ ...launchOptions(engine), args: [...(ARGS[engine] || []), ...(options.args || [])], ...options.launch });
}

/**
 * The port's own page. query: '?edition=nl&nointro' opens the menu at once. options go to
 * browser.newContext, such as { viewport, hasTouch, isMobile, deviceScaleFactor }.
 */
export async function openGame(browser, base, query = '', options = {}) {
  const context = options.context || await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage();
  page.problems = [];
  page.on('pageerror', (e) => page.problems.push(String(e.stack || e)));
  page.on('console', (m) => { if (m.type() === 'error') page.problems.push(m.text()); });
  await page.goto(`${base}${query}`);
  if (!options.chooser) {
    await page.waitForFunction(() => window.redcat?.panel || !document.getElementById('problem').hidden, null, { timeout: 60000 });
    if (await page.locator('#problem').isVisible()) throw new Error(`the page shows: ${await page.locator('#problem').textContent()}\n${page.problems.join('\n')}`);
  }
  return page;
}

/** What the game does now: { program, state (source/engine/engine.js: STATE), pointer }. */
export const state = (page) => page.evaluate(() => ({ program: redcat.engine.program, state: redcat.engine.state, pointer: redcat.engine.pointerAt }));

/** Waits until test(engine) is true. test is code of the page: '(e) => e.program === "rrr"'. */
export const until = (page, test, timeout = 20000) => page.waitForFunction(`(${test})(window.redcat.engine)`, null, { timeout });

// Asked again and again from outside: the desktop package's content policy forbids strings as code.
export async function poll(page, what, test, seconds = 60) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await page.waitForTimeout(100)) {
    const s = await page.evaluate(() => (window.redcat?.engine ? { program: redcat.engine.program, state: redcat.engine.state } : { program: null, state: 0 }));
    if (test(s)) return s;
  }
  throw new Error(`waited ${seconds} s for ${what}`);
}

/** From the film to the menu, as a new player called Pip. known: the player is there already. */
export async function toMenu(page, edition, known = false) {
  const menu = edition === 'nl' ? 'rrrmenu' : 'rrrm';
  await poll(page, 'the film', (s) => s.program === 'intro' && s.state & 2);
  await page.waitForTimeout(800);
  await page.keyboard.press('e', { delay: 80 });
  await poll(page, 'the menu', (s) => s.program === menu);
  if (known) { await page.waitForTimeout(1500); return; }
  for (const end = Date.now() + 90000; !((await state(page)).state & 1);) {
    if (Date.now() > end) throw new Error('no question for a name');
    await page.waitForTimeout(1500);
    // the German menu begins with the list of players, on an empty line
    if (edition === 'de' && !((await state(page)).state & 1)) await page.keyboard.press('Enter', { delay: 90 });
    await page.waitForTimeout(500);
  }
  for (const k of ['p', 'i', 'p', 'Enter']) await page.keyboard.press(k, { delay: 90 });
  await page.waitForFunction((e) => (localStorage.getItem(`redcatrekenrace:save:${e}`) || '').length > 100, edition, { timeout: 60000, polling: 200 });
}

/** One of the 23 races, through the developer section of the settings. */
export async function openRace(page, index = 0) {
  await page.evaluate(() => { redcat.settings.set('developer', true); redcat.openPanel(); });
  await page.locator('[data-dev=race]').selectOption({ index });
  await page.locator('[data-go=race]').click();
  for (const end = Date.now() + 90000; ; await page.waitForTimeout(150)) {
    const go = await page.evaluate(() => { const { engine } = redcat; if (engine.program === 'rrr' && engine.state & 4) redcat.skip(); return engine.program === 'rrr' && engine.state & 8 && !(engine.state & 20); });
    if (go) return;
    if (Date.now() > end) throw new Error('the race did not start');
  }
}

/** Where RedCat is: x, y. */
export const place = (page) => page.evaluate(() => { const m = redcat.engine.module; return [...new Int32Array(m.HEAPU8.buffer, m._pc_race_state(), 2)]; });

/** Holds a key of the race for a while and says how far RedCat came. */
export async function drive(page, key = 'ArrowDown', ms = 2000) {
  const from = await place(page);
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  const to = await place(page);
  await page.keyboard.up(key);
  return Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]));
}

/** The files the game keeps for an edition, with their content. */
export const saved = (page, edition) => page.evaluate((e) => JSON.parse(localStorage.getItem(`redcatrekenrace:save:${e}`) || '{}'), edition);
