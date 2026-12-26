#!/usr/bin/env node
// Launch check of a desktop build on Linux: chooser, film, a new player, a race, and that player after a restart.
//   quiet-audio xvfb-run -a -s "-screen 0 1280x800x24" node tools/check-desktop.mjs [program] [nl|de]
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { _electron as electron } from 'playwright';
import { drive, openRace, poll, root, saved, toMenu } from './lib/browser.mjs';

const program = resolve(process.argv[2] || `${root}release/linux-unpacked/redcatrekenrace`);
const edition = process.argv[3] || 'nl';
const out = `${root}work/desktop`;
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'redcatrekenrace-'));
let failed = 0;
const check = (ok, text) => { if (!ok) failed++; console.log(ok ? '  ok  ' : '  FAIL', text); };
const problems = [];
// Without this the window opens on the desktop of whoever uses this computer.
const env = { ...process.env, REDCATREKENRACE_USER_DATA: profile, XDG_SESSION_TYPE: 'x11' };
delete env.WAYLAND_DISPLAY;
async function start() {
  const app = await electron.launch({ executablePath: program, args: ['--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=gl'], env, timeout: 60000 });
  const page = await app.firstWindow();
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.locator(`#chooser button[data-edition=${edition}]`).waitFor({ timeout: 60000 });
  await page.waitForTimeout(900);
  return { app, page };
}
const shot = (page, name) => page.screenshot({ path: `${out}/${edition}-${name}.png` });

let { app, page } = await start();
check(true, `chooser: ${JSON.stringify(await app.evaluate(({ app }) => [app.getName(), app.getVersion(), process.versions.electron]))}`);
await shot(page, 'chooser');
await page.locator(`#chooser button[data-edition=${edition}]`).click();
await poll(page, 'the film', (s) => s.program === 'intro' && s.state & 2);
await page.waitForTimeout(1500);
await shot(page, 'film');
await toMenu(page, edition);
await shot(page, 'menu');
check(true, 'film, a new player, main menu');
await page.evaluate(() => redcat.settings.set('fps', true));
await openRace(page, 0);
const far = await drive(page, 'ArrowRight', 1500);
await shot(page, 'race');
check(far > 30, `the race runs: ${far} pixels, ${await page.locator('#fps').textContent()}`);
const files = await saved(page, edition);
await app.close();
({ app, page } = await start());
await page.locator(`#chooser button[data-edition=${edition}]`).click();
await poll(page, 'the film', (s) => s.program === 'intro' && s.state & 2);
await toMenu(page, edition, true);
await shot(page, 'menu-again');
const again = await saved(page, edition);
check(await page.evaluate(() => redcat.settings.get('fps')) && Object.keys(files).length && Object.keys(files).every((n) => again[n]) && !((await page.evaluate(() => redcat.engine.state)) & 1 && edition === 'nl'), `after a restart: ${Object.keys(again)}`);
await app.close();
check(!problems.length, `no errors ${problems.slice(0, 3)}`);
rmSync(profile, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
