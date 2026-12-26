#!/usr/bin/env node
// The game in Chrome on an Android device or emulator, with real taps from `adb shell input`: chooser, film, the name
// on the port's keyboard, the menu, a sum, a race with the stick in portrait and landscape, the player after Chrome was
// closed, both editions. Method from A2 Racer 4's tools/check-android.mjs.
//   ANDROID_SERIAL=emulator-5590 node tools/check-android.mjs [folder]     (dist/web)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { _android } from 'playwright';
import { openRace, place as boat, poll, root, saved, state } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const ADB = process.env.ADB || join(homedir(), 'Android/Sdk/platform-tools/adb');
const serial = process.env.ANDROID_SERIAL;
if (!serial) throw new Error('ANDROID_SERIAL is missing: say which device is yours');
const out = `${root}work/android/`;
mkdirSync(out, { recursive: true });
const adb = (...a) => execFileSync(ADB, ['-s', serial, ...a], { encoding: 'utf8' }).trim();
const sh = (cmd) => adb('shell', cmd);
const sleep = (ms) => new Promise((done) => { setTimeout(done, ms); });
const results = [];
const check = (ok, text) => { results.push([!!ok, text]); console.log(ok ? '  ok  ' : '  FAIL', text); };

const server = await serve(process.argv[2] || `${root}dist/web`);
const port = new URL(server.url).port;
adb('reverse', `tcp:${port}`, `tcp:${port}`);
const device = (await _android.devices()).find((d) => d.serial() === serial);
const info = { model: device.model(), android: sh('getprop ro.build.version.release'), chrome: sh('dumpsys package com.android.chrome | grep versionName').split('\n')[0].split('=')[1] };
console.log(JSON.stringify(info));
const rotate = async (r) => { sh('settings put system accelerometer_rotation 0'); sh(`settings put system user_rotation ${r}`); await sleep(2500); };
await rotate(0);
await device.shell('am force-stop com.android.chrome');
let context = await device.launchBrowser();
const problems = [];
const watch = (p) => {
  p.on('pageerror', (e) => problems.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') problems.push(m.text().slice(0, 200)); });
  return p;
};
let page = watch(await context.newPage());

/** Where the page lies on the screen, from one real tap on it. */
async function place(x = 540, y = 1250) {
  for (let k = 0; k < 4; k++) {
    await page.evaluate(() => { window.tapped = null; addEventListener('pointerdown', (e) => { window.tapped = [e.clientX, e.clientY, devicePixelRatio]; }, { once: true, capture: true }); });
    sh(`input tap ${x} ${y}`);
    await sleep(700);
    const t = await page.evaluate(() => window.tapped);
    if (t) return { dpr: t[2], x: x - t[0] * t[2], y: y - t[1] * t[2] };
    const ui = sh('uiautomator dump /data/local/tmp/ui.xml > /dev/null 2>&1; cat /data/local/tmp/ui.xml; rm -f /data/local/tmp/ui.xml');
    const no = /text="(?:No thanks|Got it)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(ui);
    if (no) { sh(`input tap ${(+no[1] + +no[3]) >> 1} ${(+no[2] + +no[4]) >> 1}`); await sleep(1500); }
  }
  throw new Error('no tap reached the page');
}
async function on(selector, fx = 0.5, fy = 0.5) {
  const box = await page.locator(selector).boundingBox();
  return [Math.round(at.x + (box.x + box.width * fx) * at.dpr), Math.round(at.y + (box.y + box.height * fy) * at.dpr)];
}
const tap = async (selector) => { sh(`input tap ${(await on(selector)).join(' ')}`); await sleep(500); };
const picture = (name) => writeFileSync(`${out}${name}.png`, execFileSync(ADB, ['-s', serial, 'exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }));
let at;

/** Taps a point of the 640 by 480 picture. */
async function tapGame(x, y) {
  const [px, py] = await page.evaluate(([gx, gy]) => { const { menu } = redcat.screen; return [(menu.x + ((gx + 0.5) * menu.w) / 640) / devicePixelRatio, (menu.y + ((gy + 0.5) * menu.h) / 480) / devicePixelRatio]; }, [x, y]);
  sh(`input tap ${Math.round(at.x + px * at.dpr)} ${Math.round(at.y + py * at.dpr)}`);
  await sleep(700);
}

/** Holds the stick with a real finger, each way for a moment, and says how far RedCat came. */
async function drive(name) {
  let far = 0;
  for (const [fx, fy] of [[0.5, 0.95], [0.95, 0.5], [0.5, 0.05], [0.05, 0.5]]) {
    const [x, y] = await on('#stick', fx, fy);
    const from = await boat(page);
    const finger = spawn(ADB, ['-s', serial, 'shell', 'input', 'swipe', x, y, x, y, 2200].map(String));
    const gone = new Promise((done) => { finger.on('exit', done); });
    await sleep(1700);
    if (!far) picture(name);
    const to = await boat(page);
    far = Math.max(far, Math.round(Math.hypot(to[0] - from[0], to[1] - from[1])));
    await gone;
    if (far > 60) break;
  }
  const [fps, audio, size] = await page.evaluate(() => [redcat.fps, redcat.engine.audio?.context?.state, [canvas.width / devicePixelRatio / innerWidth, canvas.height / devicePixelRatio / innerHeight]]);
  check(far > 30, `${name}: the stick drives ${far} pixels, ${Math.round(fps)} FPS, sound ${audio}`);
  check(size.every((v) => Math.abs(v - 1) < 0.03), `the picture fills the screen: ${size.map((v) => v.toFixed(2))}`);
}

try {
  await page.setContent('<meta name="viewport" content="width=device-width, initial-scale=1"><body style="margin:0;height:100vh;background:#123"></body>');
  at = await place();
  for (const edition of ['nl', 'de']) {
    if (process.env.EDITION && process.env.EDITION !== edition) continue;
    const menu = edition === 'nl' ? 'rrrmenu' : 'rrrm';
    await rotate(0);
    await page.goto(server.url);
    await page.locator('#chooser button').first().waitFor({ timeout: 60000 });
    await sleep(900);
    picture(`${edition}-chooser`);
    await tap(`#chooser button[data-edition=${edition}]`);
    await page.waitForFunction(() => window.redcat?.panel, null, { timeout: 90000 });
    await poll(page, 'the film', (s) => s.program === 'intro' && s.state & 2);
    await sleep(1500);
    at = await place(540, 2000); // the first tap may have opened full screen; this one may already skip the film
    if (await page.locator('#skip').isVisible()) await tap('#skip');
    await poll(page, 'the menu', (s) => s.program === menu);
    await sleep(2500);
    if (edition === 'de' && !((await state(page)).state & 1)) { await tapGame(225, 440); await sleep(1500); } // Ok under the list of players
    await poll(page, 'the name question', (s) => s.state & 1);
    await sleep(800);
    picture(`${edition}-name`);
    for (const key of ['P', 'i', 'p']) await tap(`#name-keyboard button:text-is("${key}")`);
    await tap('#name-keyboard .main');
    await sleep(1500);
    picture(`${edition}-menu`);
    const files = await saved(page, edition);
    check(Object.keys(files).length, `${edition}: chooser, film, name and menu with real taps, saved ${Object.keys(files)}`);
    await page.evaluate(() => { redcat.settings.set('developer', true); redcat.openPanel(); });
    await page.locator('[data-dev=exercise]').selectOption({ index: 0 });
    await page.locator('[data-go=exercise]').click();
    const sum = () => page.evaluate(() => { const m = redcat.engine.module; return redcat.engine.program === 'reken' && m ? [...new Int32Array(m.HEAPU8.buffer, m._pc_exercise_state(), 4)] : [0, 0, 0, 0]; });
    let v = await sum();
    for (const end = Date.now() + 60000; !(v[0] === 1 && v[2] === 1); v = await sum()) {
      if (Date.now() > end) throw new Error(`no sum ${v}`);
      if ((await state(page)).state & 4 && await page.locator('#skip').isVisible()) await tap('#skip');
      await sleep(400);
    }
    await sleep(600);
    await tapGame(53, 370); // the button 1
    const typed = (await sum())[3];
    picture(`${edition}-sum`);
    check(typed === 1, `${edition}: a digit of the answer with a tap: ${typed}`);
    await openRace(page, 0);
    at = await place(540, 700);
    await drive(`${edition}-portrait`);
    await rotate(1);
    at = await place(1200, 300);
    await drive(`${edition}-landscape`);
  }
  const heap = await page.evaluate(() => redcat.engine.module.HEAPU8.length / 1048576);
  check(heap <= 128, `engine memory ${heap} MB`);
  await page.evaluate(() => redcat.settings.set('fps', true));
  await rotate(0);
  sh('input keyevent KEYCODE_HOME'); // as a player leaves; Chrome then writes to its disk
  await sleep(3000);
  await context.close();
  await device.shell('am force-stop com.android.chrome');
  context = await device.launchBrowser();
  page = watch(await context.newPage());
  await page.goto(`${server.url}?edition=nl&nointro`);
  await page.waitForFunction(() => window.redcat?.panel, null, { timeout: 90000 });
  await sleep(4000);
  picture('again');
  const kept = [await page.evaluate(() => redcat.settings.get('fps')), Object.keys(await saved(page, 'nl'))];
  check(kept[0] && kept[1].length, `after Chrome was closed: ${JSON.stringify(kept)}`);
  check(!problems.length, `no errors ${problems.slice(0, 3).join(' | ')}`);
} finally {
  await context.close().catch(() => {});
  adb('reverse', '--remove', `tcp:${port}`);
  await device.close();
  server.close();
}
writeFileSync(`${out}summary.json`, JSON.stringify({ info, results, problems }, null, 1));
process.exit(results.some(([ok]) => !ok) ? 1 : 0);
