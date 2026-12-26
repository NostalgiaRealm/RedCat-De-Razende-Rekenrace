#!/usr/bin/env node
// "Developer tools and unreleased content": off by default and nothing to see; a race, an exercise, following a racer and
// an unused sound from the panel; the player's files stay what they were; and the way back to the regular game.
//   quiet-audio node tools/check-developer.mjs [chromium|firefox|webkit]
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, root } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const engine = process.argv[2] || 'chromium';
const out = join(root, 'work/checks/developer');
mkdirSync(out, { recursive: true });
const server = await serve(join(root, process.env.DIST || 'dist/web'));
const browser = await launch(engine);
const failed = [];
const expect = (good, what) => { console.log(`${good ? 'ok  ' : 'FAIL'} ${what}`); if (!good) failed.push(what); };
await Promise.all([['nl', 1280, 720], ['de', 390, 844]].map(async ([edition, width, height]) => {
  const page = await openGame(browser, server.url, `?edition=${edition}&nointro`, { viewport: { width, height } });
  const stored = () => page.evaluate((e) => localStorage.getItem(`redcatrekenrace:save:${e}`), edition);
  const shot = (name) => page.screenshot({ path: join(out, `${engine}-${edition}-${name}.png`) });
  const open = async () => { await page.evaluate(() => redcat.openPanel()); await page.locator('#developer').scrollIntoViewIfNeeded(); };
  const program = (name) => page.waitForFunction((n) => redcat.engine.program === n, name, { timeout: 30000 });
  await page.waitForFunction(() => redcat.engine.state & 1 || redcat.engine.program === 'rrrm', null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  if (edition === 'de') await page.evaluate(() => { redcat.engine.key(28, true); setTimeout(() => redcat.engine.key(28, false), 200); });
  if (edition === 'de') await page.waitForFunction(() => redcat.engine.state & 1);
  await page.keyboard.type('Pip', { delay: 120 });
  await page.keyboard.press('Enter', { delay: 120 });
  await page.waitForTimeout(1500);
  const before = await stored();
  await page.evaluate(() => redcat.openPanel());
  expect(await page.locator('#developer > *').count() === 0, `${edition}: nothing to see until it is switched on`);
  await page.locator('[data-key=developer]').check();
  await page.locator('[data-dev=sound]').selectOption('YIPPEE.WAV');
  await page.locator('[data-go=sound]').click();
  await page.waitForTimeout(400);
  await shot('panel');
  await page.locator('[data-dev=race]').selectOption('0:1');
  await page.locator('[data-go=race]').click();
  await program('rrr');
  for (let i = 0; i < 60 && await page.evaluate(() => { const { state } = redcat.engine; return !(state & 8) || state & 20; }); i++) {
    if (await page.evaluate(() => redcat.engine.state & 4)) await page.evaluate(() => { redcat.engine.key(1, true); setTimeout(() => redcat.engine.key(1, false), 150); });
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(2500);
  await shot('race');
  await open();
  await page.locator('[data-go=follow]').nth(1).click();
  await page.waitForTimeout(2500);
  await shot('follow');
  await open();
  await page.locator('[data-dev=exercise]').selectOption('4');
  await page.locator('[data-dev=groep]').selectOption('8');
  await page.locator('[data-go=exercise]').click();
  await program('reken');
  await page.waitForTimeout(2000);
  await shot('exercise');
  expect(before !== null && before === await stored(), `${edition}: the player's files are what they were (${before?.length} characters)`);
  await open();
  await page.locator('[data-go=back]').click();
  await page.waitForFunction(() => window.redcat && !redcat.sandbox && redcat.engine.program, null, { timeout: 30000 });
  expect(before === await stored(), `${edition}: back in the regular game with the same files`);
  expect(!page.problems.length, `${edition}: no errors ${page.problems}`);
}));
await browser.close();
server.close();
process.exit(failed.length ? 1 : 0);
