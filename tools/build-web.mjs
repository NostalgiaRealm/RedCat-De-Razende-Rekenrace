#!/usr/bin/env node
// Puts the website together in dist/web, from the engine (tools/build-engine.sh), the packs
// (tools/build-assets.mjs) and source/. Every file but index.html has its content in its name,
// so an update never mixes with what a browser or an open tab still has.
//   node tools/build-web.mjs [edition...]
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = join(root, process.env.OUT || 'dist/web'); // OUT: while a check still uses the other
const all = JSON.parse(readFileSync(join(root, 'tools/editions.json')));
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(all);
// OLDER=0.9.0 makes a stand-in for an older release, for tools/check-upgrade.mjs: other names for the
// program, the page's script and the data list, with the same content.
const older = process.env.OLDER;
const version = older || JSON.parse(readFileSync(join(root, 'package.json'))).version;

const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 12);
rmSync(out, { recursive: true, force: true });
for (const folder of ['src', 'engine', 'data/packs', 'assets']) mkdirSync(join(out, folder), { recursive: true });

/** Writes it under its hash; gives the address from index.html. */
function put(folder, name, data) {
  if (older && /^(src|engine|data)$/.test(folder) && /\.(js|json)$/.test(name)) data = Buffer.concat([Buffer.from(data), Buffer.from("\n")]);
  const extension = extname(name);
  const file = `${folder}/${basename(name, extension)}-${hash(data)}${extension}`;
  writeFileSync(join(out, file), data);
  return file;
}
const link = (from, to) => { if (!existsSync(to)) try { linkSync(from, to); } catch { cpSync(from, to); } };

const engines = join(root, 'game-data/engine');
const editions = [];
for (const id of wanted) {
  const { label, title, programs } = all[id];
  const manifest = readFileSync(join(root, 'game-data/data', `${id}.json`));
  for (const { file } of JSON.parse(manifest).packs) link(join(root, 'game-data/data', file), join(out, 'data', file));
  editions.push({
    id, label, title,
    data: basename(put('data', `${id}.json`, manifest)),
    programs: Object.fromEntries(Object.keys(programs).map((name) => [name, {
      js: put('engine', `${id}-${name}.js`, readFileSync(join(engines, id, `${name}.js`))),
      wasm: put('engine', `${id}-${name}.wasm`, readFileSync(join(engines, id, `${name}.wasm`))),
    }])),
  });
}

const bundle = await build({
  entryPoints: [join(root, 'source/main.js')], bundle: true, format: 'esm', target: 'es2022', minify: true,
  external: ['module'], legalComments: 'none', write: false, logLevel: 'warning',
});
const script = put('src', 'main.js', bundle.outputFiles[0].contents);
const style = put('src', 'style.css', readFileSync(join(root, 'source/style.css')));
if (existsSync(join(root, 'source/assets'))) cpSync(join(root, 'source/assets'), join(out, 'assets'), { recursive: true });
// The licenses ask for their text in every copy: the website, and through it each package.
const licenses = [
  ['The game programs: RedCat De Razende Rekenrace decompilation, https://github.com/NL-Retro-Decomps/redcat-rrr', 'original-game-decompiled/redcat-rrr/LICENSE'],
].map(([what, file]) => `${what}\n\n${readFileSync(join(root, file), 'utf8').trim()}\n`);
writeFileSync(join(out, 'assets/licenses.txt'), licenses.join(`\n${'-'.repeat(80)}\n\n`));
const icon = join(root, 'source/favicon.ico');
if (existsSync(icon)) cpSync(icon, join(out, 'favicon.ico'));

const release = JSON.stringify({ version, editions }).replace(/</g, '\\u003c');
writeFileSync(join(out, 'index.html'), readFileSync(join(root, 'source/index.html'), 'utf8')
  .replace('src/style.css', style)
  .replace('<script type="module" src="src/main.js"', `<script type="application/json" id="release">${release}</script>\n<script type="module" src="${script}"`));

let size = 0;
let count = 0;
for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  count++;
  size += readFileSync(join(entry.parentPath, entry.name)).length;
}
console.log(`dist/web: version ${version}, ${editions.map((e) => e.id).join(', ')}, ${count} files, ${size} bytes`);
