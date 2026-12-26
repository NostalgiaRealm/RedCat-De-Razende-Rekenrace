#!/usr/bin/env node
// The race runs at its own pace, whatever the picture does: 30 steps a second with an unlocked picture, at about 60 and
// on an imitated phone eight times slower, also after a pause; and with the same seed and the same keys at the same
// steps everybody is in the same place after 240 steps. Prints the pictures per second. An imitated phone proves
// nothing about a real one.
//   quiet-audio node tools/check-speed.mjs [seconds]
import { launch, openGame, openRace, root } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const seconds = Number(process.argv[2] || 9);
const server = await serve(process.env.DIST ? root + process.env.DIST : `${root}dist/web`);
let failed = 0;
const lines = [];
const places = {};
await Promise.all([
  ['unlocked 1920x1080', 1, ['--disable-frame-rate-limit', '--disable-gpu-vsync'], { viewport: { width: 1920, height: 1080 } }],
  ['60 Hz 1280x720', 1, [], { viewport: { width: 1280, height: 720 } }],
  ['phone, 8 times slower', 8, ['--disable-frame-rate-limit', '--disable-gpu-vsync'], { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }],
].map(async ([name, slower, args, options]) => {
  const browser = await launch('chromium', { args });
  const page = await openGame(browser, server.url, '?edition=nl&nointro&seed=7', options);
  await page.waitForTimeout(800);
  await openRace(page, 0);
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slower });
  const r = await page.evaluate(async (ms) => {
    const { engine } = redcat;
    const m = engine.module;
    const now = () => [...new Int32Array(m.HEAPU8.buffer, m._pc_race_state(), 34)];
    const frame = () => new Promise((done) => { requestAnimationFrame(done); });
    // Keys at fixed steps, the way a player holds them.
    const keys = [[20, 0x50, true], [90, 0x4d, true], [140, 0x50, false], [180, 0x4d, false], [190, 0x50, true], [235, 0x50, false]];
    const times = [];
    let last = performance.now();
    let place = null;
    const first = now()[33];
    const from = last;
    let after = null;
    while (last - from < ms) {
      const t = await frame();
      const v = now();
      while (keys.length && v[33] >= keys[0][0]) { const [, code, down] = keys.shift(); engine.key(code, down); }
      if (!place && v[33] >= 240) place = v[33] === 240 ? v.slice(0, 33).filter((_, i) => i % 11 < 2) : [v[33]];
      times.push(performance.now() - last);
      last = performance.now();
      if (t < 0) break;
    }
    const pace = ((now()[33] - first) * 1000) / (last - from);
    redcat.ask(); await new Promise((d) => { setTimeout(d, 1500); });
    const stopped = now()[33]; await new Promise((d) => { setTimeout(d, 500); });
    const still = now()[33] === stopped;
    redcat.closeQuestion(); const t0 = performance.now(); const s0 = now()[33]; await new Promise((d) => { setTimeout(d, 3000); });
    after = ((now()[33] - s0) * 1000) / (performance.now() - t0);
    times.sort((a, b) => a - b);
    return { pace, still, after, place, fps: (times.length * 1000) / times.reduce((a, b) => a + b, 0), slow: 1000 / times[Math.floor(times.length * 0.99)], heap: m.HEAPU8.length / 1048576, page: Math.round((performance.memory?.usedJSHeapSize || 0) / 1048576) };
  }, seconds * 1000);
  places[name] = r.place;
  const ok = Math.abs(r.pace - 30) < 1 && Math.abs(r.after - 30) < 1.2 && r.still;
  if (!ok) failed++;
  lines.push(`${ok ? '  ok  ' : '  FAIL'} ${name}: ${r.pace.toFixed(1)} steps a second, ${r.after.toFixed(1)} after a pause${r.still ? '' : ' (which did not stop it)'}, ${r.fps.toFixed(0)} FPS, slowest 1% ${r.slow.toFixed(0)}, engine ${r.heap} MB, page ${r.page} MB`);
  await browser.close();
}));
console.log(lines.join('\n'));
const same = new Set(Object.values(places).map(String)).size === 1 && Object.values(places)[0]?.length === 6;
if (!same) failed++;
console.log(`${same ? '  ok  ' : '  FAIL'} after 240 steps everybody is in the same place: ${JSON.stringify(places)}`);
server.close();
process.exit(failed ? 1 : 0);
