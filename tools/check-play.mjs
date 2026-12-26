#!/usr/bin/env node
// Plays the first world for real, with the keyboard and the mouse, from an empty browser to the winner's film: the
// intro, the name, the exercise with a wrong answer, Memory, three races with a boost and a rocket (the first one
// lost), the podium each time and the film. Then the page is closed, opened again and the player has to be there.
//   quiet-audio node tools/check-play.mjs [chromium|firefox|webkit] [nl|de] [folder for pictures]
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import * as playwright from 'playwright';
import { join } from 'node:path';
import { launchOptions, openGame, root } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const [,, engine = 'chromium', edition = 'nl', out = 'work/play'] = process.argv;
const menu = edition === 'nl' ? 'rrrmenu' : 'rrrm';
const RACE = 8;
const folder = join(root, out);
await mkdir(folder, { recursive: true });
const server = await serve(join(root, process.env.DIST || 'dist/web'));
const profile = await mkdtemp(join(folder, 'profile-'));         // a real browser profile on disk, closed and started again
const open = () => playwright[engine].launchPersistentContext(profile, { ...launchOptions(engine), viewport: { width: 1280, height: 720 } });
let context = await open();
let page = await openGame(null, server.url, `?edition=${edition}`, { context });
const began = Date.now();
const problems = [];
const seen = [];
let picture = 0;

const say = (text) => console.log(`${((Date.now() - began) / 1000).toFixed(1).padStart(7)}  ${text}`);
const shot = async (name) => { await page.screenshot({ path: join(folder, `${engine}-${edition}-${String(++picture).padStart(2, '0')}-${name}.png`) }); };
const now = () => page.evaluate(() => ({ program: redcat.engine.program, state: redcat.engine.state, areas: redcat.engine.areas().map((a) => a.key) }));
const press = async (key, ms = 90) => { await page.keyboard.press(key, { delay: ms }); };
const wait = (ms) => page.waitForTimeout(ms);
async function until(what, test, seconds = 30, quiet = false) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const s = await now();
    if (await test(s)) return s;
    if (Date.now() > end) {
      if (!quiet) await shot('stuck');
      throw new Error(`waited ${seconds} s for: ${what}; now ${JSON.stringify(s)}`);
    }
    await wait(60);
  }
}
const click = async (x, y) => {
  const [px, py] = await page.evaluate(([gx, gy]) => {
    const { menu } = redcat.screen;
    return [(menu.x + ((gx + 0.5) * menu.w) / 640) / devicePixelRatio, (menu.y + ((gy + 0.5) * menu.h) / 480) / devicePixelRatio];
  }, [x, y]);
  await page.mouse.move(px, py);
  await page.mouse.down();
  await wait(90);
  await page.mouse.up();
};

/** Drives one race along the third racer's route. slow: seconds to stand still first, so that it is lost. */
async function race(slow) {
  await until('the race', (s) => s.program === 'rrr' && s.state & RACE, 60);
  await shot('race-start');
  const result = await page.evaluate(async ({ slowFor }) => {
    const { engine } = redcat;
    const codes = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
    const held = {};
    const send = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
    const hold = (want) => { for (const [name, code] of Object.entries(codes)) if (Boolean(want[name]) !== Boolean(held[name])) { held[name] = Boolean(want[name]); send(code, held[name]); } };
    const tap = async (code) => { send(code, true); await new Promise((r) => { setTimeout(r, 120); }); send(code, false); };
    const start = performance.now();
    const used = { boosts: 0, rockets: 0 };
    let next = 1; let last = null; let still = 0; let lost = 0; let side = 1; let first = null; let ending = null; let shotAt = 0; let shots = 0;
    while (engine.program === 'rrr' && engine.state & 8) {
      const m = engine.module;
      const at = m._pc_race_state() >> 2;
      const v = Array.from(new Int32Array(m.HEAPU8.buffer, at * 4, 35 + 400));
      const [x, y, , , , fuel, damage, boosts, rockets] = v;
      first ||= { boosts, rockets };
      const count = v[34];
      const way = (i) => [v[35 + i * 2], v[36 + i * 2]];
      while (next < count - 1 && Math.abs(way(next)[0] - x) + Math.abs(way(next)[1] - y) < 100) next++;
      ending = { finished: [v[10], v[21], v[32]], fuel, damage, boosts, rockets, steps: v[33], next, count };
      if (v[10] || performance.now() - start > 240000) break;
      const passed = (performance.now() - start) / 1000;
      let [dx, dy] = [way(next)[0] - x, way(next)[1] - y];
      if (passed < slowFor) { await new Promise((r) => { setTimeout(r, 50); }); continue; }
      still = last && Math.abs(last[0] - x) + Math.abs(last[1] - y) < 2 ? still + 1 : 0;
      last = [x, y];
      if (still > 25 && !lost) { lost = 14; side = -side; }
      if (lost) { lost--; [dx, dy] = Math.abs(dx) > Math.abs(dy) ? [-dx * 0.3, side * 100] : [side * 100, -dy * 0.3]; }
      hold({ left: dx < -12, right: dx > 12, up: dy < -12, down: dy > 12 });
      if (!lost && passed > slowFor + 3 && passed - shotAt > 6) {
        shotAt = passed;
        shots++;
        if (shots % 2 && boosts) tap('Enter').then(() => {});
        else if (rockets) tap('ShiftRight').then(() => {});
      }
      used.boosts = Math.max(used.boosts, first.boosts - boosts);
      used.rockets = Math.max(used.rockets, first.rockets - rockets);
      await new Promise((r) => { setTimeout(r, 33); });
    }
    hold({});
    return { ...ending, used, seconds: Math.round((performance.now() - start) / 1000) };
  }, { slowFor: slow });
  say(`race: ${JSON.stringify(result)}`);
  await shot('race-end');
  return result;
}

/** One exercise: right answers, apart from the wrong ones asked for. */
async function exercise(wrong) {
  const info = () => page.evaluate(() => {
    const m = redcat.engine.module;
    if (redcat.engine.program !== 'reken' || !m) return null;
    return Array.from(new Int32Array(m.HEAPU8.buffer, m._pc_exercise_state(), 402));
  });
  let sums = 0;
  let done = 0;
  let shown = false;
  let waited = 0;
  for (;;) {
    const s = await now();
    if (s.program !== 'reken') break;
    const v = await info();
    if (!v) continue;
    if (s.state & 4) { await press('e'); await wait(400); continue; }
    if (!shown) { shown = true; await wait(500); await shot(`exercise-${v[0]}`); }
    if (v[0] === 1) {
      if (v[2] !== 1 || v[3]) { await wait(60); continue; }        // no question yet
      const bad = wrong > 0;
      const text = String(bad ? v[1] + 1 : v[1]);
      let typed = 0;
      for (let tries = 0; typed < text.length && tries < 12; tries++) {
        await press(text[typed], 70);
        await wait(60);
        typed = (await info())?.[3] ?? text.length;
      }
      if (bad && !sums) await shot('answer-typed');
      await press('Enter');
      if (bad) { wrong--; await wait(400); await shot('wrong-answer'); }
      sums++;
      await until('the next sum', async (t) => t.program !== 'reken' || t.state & 4 || !(await info())?.[3], 25);
    } else if (v[0] === 2) {
      await press(String((wrong > 0 ? v[1] + 1 : v[1]) % 3 + 1));
      if (wrong > 0) wrong--;
      sums++;
      await wait(1800);
    } else if (v[0] === 3) {
      const cards = Array.from({ length: v[1] }, (_, i) => ({ kind: v[2 + i * 4], answer: v[3 + i * 4], x: v[4 + i * 4], y: v[5 + i * 4] }));
      const sum = cards.find((c) => c.kind === 0);
      if (!sum) { await wait(100); continue; }
      const answer = cards.find((c) => c.kind === 1 && (wrong > 0 ? c.answer !== sum.answer : c.answer === sum.answer));
      if (!answer) {                 // the cards are still being dealt
        if (++waited > 100) throw new Error('a card without its answer');
        await wait(100);
        continue;
      }
      waited = 0;
      const left = cards.filter((c) => c.kind >= 0).length;
      await click(sum.x, sum.y);
      await wait(350);
      await click(answer.x, answer.y);
      if (wrong > 0) { wrong--; await wait(500); await shot('memory-wrong'); }
      sums++;
      await until('the cards', async (t) => t.program !== 'reken' || (await info())?.slice(2).filter((_, i) => i % 4 === 0 && i / 4 < v[1]).filter((k) => k >= 0).length !== left || t.state & 4, 2.5, true).catch(() => {});
      await wait(500);
    } else throw new Error('Grote getallenspel is not in the first world');
    if (++done > 80) throw new Error('the exercise does not end');
  }
  say(`exercise: ${sums} answers`);
}

try {
  await until('the first film', (s) => s.program === 'intro' && s.state & 2, 60);
  await wait(1500);
  await shot('intro');
  await press('e');
  if (edition === 'de') {           // the list of players first, with an empty line chosen
    await until('the list of players', (s) => s.program === menu, 60);
    await wait(2000);
    await press('Enter');
  }
  await until('the name question', (s) => s.program === menu && s.state & 1, 60);
  for (const c of 'Pip') await press(c);
  await wait(200);
  await shot('name');
  await press('Enter');
  await wait(1500);
  await shot('menu');
  if (process.env.ONLY === 'menu') throw new Error('stopped after the menu');
  await until('the speech', async (s) => { if (s.state & 4) { await press('e'); return false; } return s.program === menu; });
  await wait(600);
  await press('s');
  let races = 0;
  let exercises = 0;
  for (;;) {
    const s = await now();
    const key = `${s.program}/${s.state}`;
    if (seen.at(-1) !== key) { seen.push(key); say(key); }
    if (s.program === 'rrr' && s.state & RACE) {
      const r = await race(races === 0 ? 30 : 0);
      races++;
      await until('the end of the race', (t) => !(t.state & RACE), 60);
      await wait(1200);
      await shot('after-race');
    } else if (s.program === 'reken') await exercise(exercises++ === 0 ? 2 : 1);
    else if (s.state & 2) { await wait(1200); await shot('film'); await press('e'); await wait(500); }
    else if (s.state & 4) { await wait(500); await press('e'); await wait(200); }
    else if (s.program === menu && races >= 1) { await wait(1500); await shot('menu-again'); break; }
    else await wait(100);
    if (Date.now() - began > 900000) throw new Error('fifteen minutes and not done');
  }
  say(`${races} races, ${exercises} exercises`);
  // closed and started again
  const kept = () => page.evaluate((ed) => {
    const file = JSON.parse(localStorage.getItem(`redcatrekenrace:save:${ed}`) || '{}')['RRRIO.INF'];
    if (!file) return null;
    const v = new DataView(Uint8Array.from(atob(file), (c) => c.charCodeAt(0)).buffer);
    const name = Array.from({ length: 24 }, (_, i) => v.getUint8(0x68 + i)).map((c) => String.fromCharCode(c)).join('').replace(/\0.*/, '');
    return { name, groep: v.getInt32(40, true), stage: v.getInt32(36, true), world: v.getInt32(44, true), fuel: v.getInt32(32, true), boosts: v.getInt32(12, true), rockets: v.getInt32(20, true) };
  }, edition);
  const before = await kept();
  problems.push(...page.problems, ...(await page.evaluate(() => redcat.misses)));
  await context.close();
  context = await open();
  page = await openGame(null, server.url, `?edition=${edition}&nointro`, { context });
  await until('the menu after the restart', (t) => t.program === menu, 60);
  await wait(2500);
  await shot('reopened');
  await press('Enter');
  await wait(1500);
  await shot('reopened-menu');
  const after = await kept();
  say(`kept: ${JSON.stringify(before)}`);
  if (!before || (edition === 'nl' && before.world !== 1) || JSON.stringify(before) !== JSON.stringify(after)) problems.push(`not kept: ${JSON.stringify(before)} ${JSON.stringify(after)}`);
} catch (error) {
  console.log(`FAIL ${error.message}`);
  problems.push(error.message);
}
problems.push(...page.problems, ...(await page.evaluate(() => redcat.misses)));
console.log(problems.length ? problems : 'no problems');
await context.close();
await rm(profile, { recursive: true, force: true });
server.close();
process.exit(problems.length ? 1 : 0);
