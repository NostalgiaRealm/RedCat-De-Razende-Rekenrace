#!/usr/bin/env node
// Photographs the screens of tools/lib/screen-runs.mjs for docs/screens.json:
//   node tools/capture-screens.mjs original [run...]    the original programs in DOSBox Staging (ORIGINAL_NL, ORIGINAL_DE)
//   node tools/capture-screens.mjs port [run...]        this port in Chromium, at 640 by 480 without its own buttons
// Pictures go to docs/evidence/original/ and docs/evidence/port/. Run both through quiet-audio.
import { createHash } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, openGame, root } from './lib/browser.mjs';
import { RUNS } from './lib/screen-runs.mjs';
import { serve } from './serve.mjs';

const [,, side, ...wanted] = process.argv;
const runs = RUNS.filter((r) => !wanted.length || wanted.includes(r.name));
const out = join(root, 'docs/evidence', side);
const work = join(root, 'work/capture');
const behavior = join(out, 'behavior');         // what the programs write, as JSON
mkdirSync(behavior, { recursive: true });
mkdirSync(work, { recursive: true });

function save(run) {
  const folder = join(work, `save-${run.name}`);
  rmSync(folder, { recursive: true, force: true });
  const r = spawnSync('python3', [join(root, 'tools/make-save.py'), run.edition, run.save, folder], { stdio: 'inherit' });
  if (r.status) throw new Error('make-save.py');
  return folder;
}

async function original(run, display) {
  const to = join(work, `original-${run.name}`);
  rmSync(to, { recursive: true, force: true });
  const disc = process.env[`ORIGINAL_${run.edition.toUpperCase()}`] || join(root, 'work/discs', run.edition);
  const script = join(work, `original-${run.name}.sh`);
  copyFileSync(join(root, 'tools/capture-original.sh'), script);        // bash reads a script while it runs
  const [program, ...args] = run.program;
  const code = await new Promise((done) => {
    spawn('bash', [script, disc, run.edition, to, String(display), save(run), `${program.toUpperCase()} /DAVILEX ${args.join(' ')}`, ...run.steps], { stdio: 'inherit', env: { ...process.env, HERE: join(root, 'tools'), ...(run.joystick ? { JOY: '2axis' } : {}) } }).on('exit', done);
  });
  for (const f of readdirSync(to).filter((f) => f.endsWith('.json'))) writeFileSync(join(behavior, f), `${JSON.stringify(JSON.parse(readFileSync(join(to, f))), null, 1)}\n`);
  const shots = readdirSync(to).filter((f) => f.endsWith('.png') && !/^(now|before)\.png$/.test(f));
  for (const f of shots) copyFileSync(join(to, f), join(out, f));
  console.log(`${run.name}: ${shots.length} pictures${code ? `, code ${code}` : ''}`);
}

async function port(run, browser, base) {
  // The original draws lots with the seconds of the clock, 30 or a little more in capture-original.sh: which it was,
  // shows in the first picture that is the same.
  for (const seed of run.seeds || [5]) if (await attempt(run, browser, base, seed)) return;
}

async function attempt(run, browser, base, seed) {
  const folder = save(run);
  const files = Object.fromEntries(readdirSync(folder).map((f) => [f, readFileSync(join(folder, f)).toString('base64')]));
  const context = await browser.newContext({ viewport: { width: 640, height: 480 } });
  await context.addInitScript(({ edition, saved }) => {
    if (!sessionStorage.checked) localStorage.setItem(`redcatrekenrace:save:${edition}`, JSON.stringify(saved));      // not when "Einde" loads the page again
    sessionStorage.checked = 1;
  }, { edition: run.edition, saved: files });
  if (run.joystick) {
    await context.addInitScript(() => {
      const pad = { index: 0, id: 'Joystick', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
      navigator.getGamepads = () => [pad];
      pad.buttons[16].value = 1;        // it is found once it does something
      setTimeout(() => { pad.buttons[16].value = 0; }, 1500);
    });
  }
  const page = await openGame(browser, base, `?edition=${run.edition}&seed=${seed}&start=${run.program.join(',')}`, { context });
  await page.evaluate(() => { redcat.settings.set('picture', 'sharp'); redcat.toggleOverlays(); });
  const digest = async () => createHash('md5').update(await page.screenshot()).digest('hex');
  const still = async (ms, times) => {
    const end = Date.now() + ms;
    let last = null;
    let same = 0;
    while (Date.now() < end && same < times) {
      const now = await digest();
      same = now === last && now ? same + 1 : 0;
      last = now;
      await page.waitForTimeout(40);
    }
  };
  let n = 0;
  let far = 0;
  const pixels = (goal, file) => Number(spawnSync('compare', ['-metric', 'AE', goal, file, 'null:'], { encoding: 'utf8' }).stderr.split(/\s/)[0]);
  for (const step of run.steps) {
    const [op, a, b] = step.split(':');
    if (op === 'wait') await page.waitForTimeout(Number(b || a));
    else if (op === 'load') await still(8000, 8);
    else if (op === 'key') await page.keyboard.press(a, { delay: 120 });
    else if (op === 'type') for (const c of a) await page.keyboard.press(c, { delay: 40 });
    else if (op === 'change') {
      const before = join(work, `before-${run.name}.png`);
      await page.screenshot({ path: before });
      for (const end = Date.now() + 15000; Date.now() < end;) {
        const r = spawnSync('compare', ['-extract', '640x60+0+415', '-metric', 'AE', before, 'png:-', 'null:'], { input: await page.screenshot(), encoding: 'utf8' });
        if (Number(r.stderr.split(/\s/)[0]) > 25000) break;
      }
    } else if (op === 'finish') {
      await page.waitForFunction(() => { const { state } = redcat.engine; if (state & 4) redcat.skip(); return state & 8 && !(state & 20); }, null, { polling: 300, timeout: 60000 });
      await page.waitForTimeout(1000);
      for (const racer of a.split(' ')) { await page.evaluate((n) => redcat.engine.module._pc_check_finish(n), Number(racer)); await page.waitForTimeout(300); }
    }
    else if (op === 'save') {
      const to = join(work, `port-${a}`);
      rmSync(to, { recursive: true, force: true });
      mkdirSync(to);
      const saved = await page.evaluate((e) => JSON.parse(localStorage.getItem(`redcatrekenrace:save:${e}`) || '{}'), run.edition);
      for (const [f, data] of Object.entries(saved)) writeFileSync(join(to, f), Buffer.from(data, 'base64'));
      const r = spawnSync('python3', [join(root, 'tools/read-save.py'), to], { encoding: 'utf8' });
      if (r.status) throw new Error(r.stderr);
      const files = JSON.parse(r.stdout);
      // the original's dispatcher does not run in DOSBox: there it stops where the page goes on to the menu
      writeFileSync(join(behavior, `${a}.json`), `${JSON.stringify(b ? { [b]: files[b] } : files, null, 1)}\n`);
    } else if (op === 'move') await page.mouse.move(Number(a) + 0.5, Number(b) + 0.5);
    else if (op === 'click') await page.mouse.click(Number(a) + 0.5, Number(b) + 0.5, { delay: 120 });
    else {
      const to = join(out, `${a}.png`);
      const goal = join(root, 'docs/evidence/original', `${a}.png`);
      if (op === 'shot') await still(4000, 5);
      if (op === 'shot' || !existsSync(goal)) await page.screenshot({ path: to });
      else {
        // the same moment of the original: the picture with the fewest different pixels
        let best = Infinity;
        for (const end = Date.now() + 9000; best > 200 && Date.now() < end;) {
          const picture = await page.screenshot();
          const r = spawnSync('compare', ['-metric', 'AE', goal, 'png:-', 'null:'], { input: picture, encoding: 'utf8' });
          const n = Number(r.stderr.split(/\s/)[0]);
          if (n < best) { best = n; writeFileSync(to, picture); }
        }
      }
      if (existsSync(goal)) far += pixels(goal, to);
      n++;
    }
  }
  if (page.problems.length) console.log(run.name, page.problems);
  await context.close();
  console.log(`${run.name}: ${n} pictures, ${far} pixels differ${run.seeds ? `, seed ${seed}` : ''}`);
  return far < (run.near || 100);
}

/** Runs work on each run, a few at a time. */
async function each(count, start) {
  const left = [...runs];
  await Promise.all(Array.from({ length: count }, async (_, i) => { for (let run; (run = left.shift());) await start(run, i).catch((e) => { console.log(`FAIL ${run.name}: ${e.message}`); process.exitCode = 1; }); }));
}

if (side === 'original') await each(Number(process.env.JOBS || 5), (run, i) => original(run, 150 + i));
else {
  if (!existsSync(join(root, process.env.DIST || 'dist/web'))) throw new Error('build the page first');
  const server = await serve(join(root, process.env.DIST || 'dist/web'));
  const browser = await launch('chromium');
  await each(Number(process.env.JOBS || 4), (run) => port(run, browser, server.url));
  await browser.close();
  server.close();
}
