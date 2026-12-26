#!/usr/bin/env node
// The game from a host that refuses requests: past `limit` requests in `seconds` the server answers 429 (or 503) to
// everything. The chooser has to come with its pictures, the game has to start, say that it waits, open a race, save,
// and have the bytes of the release in memory. The last run refuses everything for a while: a message and a retry.
// Starts its own server, on this computer only.
//   quiet-audio node tools/check-rate-limit.mjs [chromium|firefox|webkit] [folder]
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { drive, launch, openGame, openRace, root, saved, toMenu } from './lib/browser.mjs';
import { serve } from './serve.mjs';

const engine = process.argv[2] || 'chromium';
const folder = join(root, process.argv[3] || process.env.DIST || 'dist/web');
const inner = await serve(folder);
let failed = 0;

async function run({ status, limit, seconds, retryAfter, edition = 'nl' }) {
  const lines = [];
  const say = (text) => lines.push(text);
  const check = (ok, text) => { if (!ok) failed++; say(`${ok ? '  ok  ' : '  FAIL'} ${text}`); };
  say(limit ? `${engine}: ${status} after ${limit} requests in ${seconds} s${retryAfter ? `, Retry-After ${retryAfter}` : ''}` : `${engine}: no limit`);
  const times = [];
  const counts = { all: 0, refused: 0 };
  const proxy = createServer((req, res) => {
    const now = Date.now();
    counts.all++;
    while (times.length && times[0] <= now - seconds * 1000) times.shift();
    if (limit && times.length >= limit) {
      counts.refused++;
      res.writeHead(status, { 'Content-Type': 'text/html', ...(retryAfter ? { 'Retry-After': String(retryAfter) } : {}) });
      res.end('<h1>Too Many Requests</h1>');
      return;
    }
    times.push(now);
    req.pipe(request(new URL(req.url, inner.url), { method: req.method, headers: req.headers }, (answer) => {
      res.writeHead(answer.statusCode, answer.headers);
      answer.pipe(res);
    }).on('error', () => res.destroy()));
  });
  await new Promise((done) => { proxy.listen(0, '127.0.0.1', done); });
  const browser = await launch(engine);
  try {
    const page = await openGame(browser, `http://127.0.0.1:${proxy.address().port}/`, '', { chooser: true });
    await page.locator('#chooser button').first().waitFor({ timeout: 60000 });
    const at = counts.all;
    await page.waitForTimeout(1500);
    const waits = page.waitForFunction(() => /server is druk/.test(document.getElementById('loading-text').textContent + document.getElementById('notice').textContent), null, { timeout: 90000 }).then(() => true, () => false);
    await page.locator(`#chooser button[data-edition=${edition}]`).click();
    await page.waitForFunction(() => window.redcat?.panel, null, { timeout: 120000 });
    await toMenu(page, edition);
    say(`       ${at} requests to the chooser, ${counts.all} to the menu`);
    const start = counts.all;
    await openRace(page, 20); // a world whose files were not fetched yet
    say(`       ${counts.all - start} more to a race`);
    if (limit) {
      check(counts.refused > 0, `${counts.refused} of ${counts.all} requests were refused`);
      check(await waits, 'the player saw that the game waits');
    }
    let far = 0; // a world still on its way: the race waits for it
    for (const end = Date.now() + 40000; far < 31 && Date.now() < end;) for (const key of ['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft']) if (far < 31) far = await drive(page, key, 900);
    check(far > 30, `the race runs: ${far} pixels`);
    const packs = await page.evaluate(async () => {
      const there = [];
      const { files } = redcat.engine;
      for (const [i, pack] of files.packs.entries()) if (pack.data) there.push([files.manifest.packs[i].file, [...new Uint8Array(await crypto.subtle.digest('SHA-256', pack.data))].join()]);
      return there;
    });
    const wrong = packs.filter(([file, sum]) => [...createHash('sha256').update(gunzipSync(readFileSync(join(folder, 'data', file)))).digest()].join() !== sum);
    check(packs.length > 1 && !wrong.length, `${packs.length} packs in memory, ${wrong.length} differ from the release`);
    const names = Object.keys(await saved(page, edition));
    check(names.length > 0, `saved: ${names}`);
    const errors = page.problems.filter((p) => !/status of (429|503)/.test(p) && !(limit && /disallowed MIME type|Loading module from/.test(p)));
    check(!errors.length, `no errors ${errors.slice(0, 2).join(' | ')}`);
  } catch (error) { check(false, String(error).split('\n')[0]); }
  await browser.close();
  proxy.close();
  proxy.closeAllConnections();
  console.log(lines.join('\n'));
}

/** Everything refused after the chooser: the game says so and offers to try again, and then it starts. */
async function shut() {
  let closed = false;
  const proxy = createServer((req, res) => {
    if (closed) { res.writeHead(503, { 'Content-Type': 'text/html' }).end('<h1>Unavailable</h1>'); return; }
    req.pipe(request(new URL(req.url, inner.url), { method: req.method, headers: req.headers }, (a) => { res.writeHead(a.statusCode, a.headers); a.pipe(res); }).on('error', () => res.destroy()));
  });
  await new Promise((done) => { proxy.listen(0, '127.0.0.1', done); });
  const browser = await launch(engine);
  let text = '';
  let ok = false;
  try {
    const page = await openGame(browser, `http://127.0.0.1:${proxy.address().port}/`, '', { chooser: true });
    await page.locator('#chooser button').first().waitFor();
    await page.waitForTimeout(800);
    closed = true;
    await page.locator('#chooser button').first().click();
    await page.locator('#problem button').waitFor({ timeout: 100000 });
    text = await page.locator('#problem').textContent();
    closed = false;
    await page.locator('#problem button').click();
    await page.waitForFunction(() => window.redcat?.panel || document.querySelector('#chooser button'), null, { timeout: 30000 });
    ok = true;
  } catch (error) { text += error; }
  if (!ok) failed++;
  console.log(`${engine}: everything refused\n${ok ? '  ok  ' : '  FAIL'} ${text}`);
  await browser.close();
  proxy.close();
  proxy.closeAllConnections();
}

await Promise.all([
  run({ limit: 0 }),
  run({ status: 429, limit: 8, seconds: 4 }),
  run({ status: 429, limit: 8, seconds: 4, retryAfter: 3 }),
  run({ status: 503, limit: 8, seconds: 4 }),
  ...(process.env.SHUT === '0' ? [] : [shut()]),
]);
inner.close();
process.exit(failed ? 1 : 0);
