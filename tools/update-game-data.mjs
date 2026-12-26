#!/usr/bin/env node
// Copies what the page needs from build/ to game-data/, which git keeps: the packed files of the
// games and the compiled programs. With it a clean checkout builds the page and the packages with
// Node.js only, without the original discs or Emscripten. Run it after tools/build-engine.sh or
// tools/build-assets.mjs, and commit the result.
//   node tools/update-game-data.mjs           copy
//   node tools/update-game-data.mjs --check   only compare game-data/ with its SHA256SUMS
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, 'game-data');
const walk = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(out, join(e.parentPath, e.name))).filter((f) => f !== 'SHA256SUMS').sort();
const sums = () => walk(out).map((f) => `${createHash('sha256').update(readFileSync(join(out, f))).digest('hex')}  ${f}\n`).join('');

if (process.argv.includes('--check')) {
  if (sums() !== readFileSync(join(out, 'SHA256SUMS'), 'utf8')) throw new Error('game-data/ is damaged or incomplete: check it out again');
  console.log(`game-data/: ${walk(out).length} files, all right`);
} else {
  const editions = JSON.parse(readFileSync(join(root, 'tools/editions.json')));
  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'data/packs'), { recursive: true });
  for (const [id, { programs }] of Object.entries(editions)) {
    for (const name of Object.keys(programs)) for (const kind of ['js', 'wasm']) cpSync(join(root, 'build/engine', id, `${name}.${kind}`), join(out, 'engine', id, `${name}.${kind}`));
    cpSync(join(root, `build/data/${id}.json`), join(out, `data/${id}.json`));
    for (const { file } of JSON.parse(readFileSync(join(root, `build/data/${id}.json`))).packs) cpSync(join(root, 'build/data', file), join(out, 'data', file));
  }
  writeFileSync(join(out, 'SHA256SUMS'), sums());
  console.log(`game-data/: ${walk(out).length} files`);
}
