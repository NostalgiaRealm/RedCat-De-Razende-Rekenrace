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
