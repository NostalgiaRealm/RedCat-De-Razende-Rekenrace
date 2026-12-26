#!/usr/bin/env node
// Looks for things that flicker between two steps of the race: every step is drawn at its start, halfway and at its end
// (port/race/view.c), and nothing may be in the halfway picture that neither end has nearby. The camera follows Max, who
// drives the whole route past rockets, mines and the others.
//   quiet-audio node tools/check-flicker.mjs [chromium|firefox|webkit] [steps] [world:stage,...|all]
// FAULTY=1 follows the objects by their place in the drawing order, which has to fail. PORTRAIT=1 draws the tall view.
// The worst pictures go to work/checks/flicker/: start, halfway, end.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, root } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const engine = process.argv[2] || 'chromium';
const steps = Number(process.argv[3] || 300);
const RACES = [[0, 1, 3], [0, 2, 3], [0, 1, 2, 3], [0, 1, 3, 4], [0, 2, 3, 4], [0, 1, 2, 3, 4]].flatMap((stages, world) => stages.map((stage) => `${world}:${stage}`));
const which = process.argv[4] || 'all';
const jobs = which === 'all' ? [...RACES] : which.split(',');
const height = process.env.PORTRAIT ? 900 : 401;
const LIMIT = 30;       // mean difference of a block, of 255
const BLOCKS = 5;       // so many blocks in one step: an object. Fewer are the seam where one moving thing passes over another
const out = join(root, 'work/checks/flicker');
mkdirSync(out, { recursive: true });
const server = await serve(join(root, process.env.DIST || 'dist/web'));
let failed = 0;

async function run(job) {
  const browser = await launch(engine);
  const page = await openGame(browser, server.url, '?edition=nl&nointro', { viewport: { width: 640, height: 480 } });
  await page.waitForTimeout(800);
  await page.evaluate(() => { redcat.settings.set('developer', true); redcat.openPanel(); });
  await page.locator('[data-dev=race]').selectOption({ index: RACES.indexOf(job) });
  await page.locator('[data-go=race]').click();
  const result = await page.evaluate(async ({ steps, LIMIT, BLOCKS, height, faulty }) => {
    const { engine } = redcat;
    const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
    for (let i = 0; !(engine.program === 'rrr' && engine.state & 8) || engine.state & 20; i++) {
      if (i > 400) throw new Error(`no race: ${engine.program} ${engine.state} paused ${engine.paused}`);
      if (engine.state & 4) redcat.skip();
      await wait(100);
    }
    const m = engine.module;
    m._pc_check_fault(faulty ? 1 : 0);
    const count = () => new Int32Array(m.HEAPU8.buffer, m._pc_race_state(), 34)[33];
    const follow = async () => { engine.key(0x3d, true); await wait(250); engine.key(0x3d, false); await wait(100); };
    await follow();
    const take = (alpha) => {
      const [at, w, h, x, y] = new Int32Array(m.HEAPU8.buffer, m._pc_check_view(alpha, height), 5);
      return { pixels: m.HEAPU8.slice(at, at + w * h), w, h, x, y };
    };
    // Brightness of each colour, from the palette the page draws with.
    const colours = new Uint8Array(m.HEAPU8.buffer, m._pc_colours(), 1024).slice();
    const grey = Array.from({ length: 256 }, (_, i) => (colours[i * 4] * 77 + colours[i * 4 + 1] * 151 + colours[i * 4 + 2] * 28) >> 8);
    const B = 12;
    // The most alike block of `b` near the place given, down to 0.
    const least = (a, b, x, y, dx0, dy0, R, best) => {
      for (let r = 0; r <= R; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += (Math.abs(dy) === r ? 1 : 2 * r || 1)) {
        const [u, v] = [x + dx0 + dx, y + dy0 + dy];
        if (u < 0 || v < 0 || u + B > b.w || v + B > b.h) continue;
        let sum = 0;
        for (let j = 0; j < B && sum < best; j += 2) for (let i = 0; i < B; i += 2) sum += Math.abs(grey[a.pixels[(y + j) * a.w + x + i]] - grey[b.pixels[(v + j) * b.w + u + i]]);
        if (sum < best) best = sum;
        if (best < 36 * 8) return best;
      }
      return best;
    };
    const bad = [];
    let seen = 0; let last = count(); let busy = 0; let moved = 0; let single = 0; let waited = 0;
    while (seen < steps) {
      await new Promise((r) => { requestAnimationFrame(r); });
      if (engine.program !== 'rrr' || !(engine.state & 8)) break;
      const n = count();
      if (n === last) { if (++waited > 600) break; continue; }
      waited = 0;
      last = n; seen++;
      if (seen % 40 === 30 && moved < seen / 2) await follow();       // it was still busy with the start
      const began = performance.now();
      const [a, h, b] = [take(0), take(0.5), take(0.999)];
      if (a.x !== b.x || a.y !== b.y) moved++;
      let worst = [0]; let blocks = 0;
      // What only comes into the picture halfway is no flicker: not the blocks along the edge.
      const [ex, ey] = [Math.abs(b.x - a.x) + 2, Math.abs(b.y - a.y) + 2];
      for (let y = ey; y + B + ey <= h.h; y += B) for (let x = ex; x + B + ex <= h.w; x += B) {
        // Standing on the track, which is nearly all of it: exactly the same there.
        let value = Infinity;
        for (const e of [a, b]) {
          value = least(h, e, x, y, h.x - e.x, h.y - e.y, 0, value);
          if (value < 36 * 8) break;
        }
        if (value < 36 * 8) continue;
        // Moving, at most 24 pixels in half a step; or standing on the screen, as what the camera follows.
        for (const e of [a, b]) for (const [dx, dy] of [[h.x - e.x, h.y - e.y], [0, 0]]) if (value > 36 * 8) value = least(h, e, x, y, dx, dy, 14, value);
        value /= 36;
        if (value > LIMIT) blocks++;
        if (value > worst[0]) worst = [value, x, y];
      }
      single += blocks > 0 && blocks < BLOCKS;
      if (blocks >= BLOCKS) {
        bad.push({ step: n, blocks, value: Math.round(worst[0]), x: worst[1], y: worst[2], pictures: [a, h, b] });
        bad.sort((p, q) => q.blocks - p.blocks);
        if (bad.length > 3) bad[3].pictures = null;
      }
      busy += performance.now() - began;
    }
    let picture = null;
    if (bad.length) {
      const [w, h] = [bad[0].pictures[0].w, bad[0].pictures[0].h];
      const sheet = document.createElement('canvas');
      sheet.width = w * 3; sheet.height = h * Math.min(3, bad.length);
      const c = sheet.getContext('2d');
      bad.slice(0, 3).forEach((one, row) => one.pictures.forEach((p, i) => {
        const image = new ImageData(w, h);
        for (let k = 0; k < w * h; k++) { image.data.set(colours.subarray(p.pixels[k] * 4, p.pixels[k] * 4 + 3), k * 4); image.data[k * 4 + 3] = 255; }
        c.putImageData(image, i * w, row * h);
        c.strokeStyle = '#0ff'; c.lineWidth = 2;
        c.strokeRect(i * w + one.x - 4, row * h + one.y - 4, 20, 20);
      }));
      picture = sheet.toDataURL('image/png').split(',')[1];
    }
    return { seen, moved, last: count(), ms: Math.round(busy / Math.max(1, seen)), single, bad: bad.map(({ step, blocks, value, x, y }) => [step, blocks, value, x, y]), picture };
  }, { steps, LIMIT, BLOCKS, height, faulty: Boolean(process.env.FAULTY) }).catch((error) => ({ error: String(error), bad: [] }));
  const name = `${engine}-${job.replace(':', '-')}${process.env.FAULTY ? '-faulty' : ''}${process.env.PORTRAIT ? '-portrait' : ''}`;
  if (result.picture) writeFileSync(join(out, `${name}.png`), Buffer.from(result.picture, 'base64'));
  const ok = !result.error && !result.bad.length && result.seen >= steps * 0.6 && result.moved > result.seen / 3 && !page.problems.length;
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, result.error || `${result.seen} steps (camera moved in ${result.moved}), ${result.ms} ms each, ${result.bad.length} with something of its own, ${result.single} with a seam`, JSON.stringify(result.bad.slice(0, 5)), page.problems.slice(0, 2).join(' '));
  await browser.close();
}
await Promise.all(Array.from({ length: Number(process.env.JOBS || 6) }, async () => { while (jobs.length) await run(jobs.shift()); }));
server.close();
process.exit(failed ? 1 : 0);
