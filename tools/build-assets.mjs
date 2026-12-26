// Puts the files of the game in packs for the page: build/data/<edition>.json says where each part of each file is, and
// build/data/packs/ has them, once for both editions.
//   node tools/build-assets.mjs      ORIGINAL_NL, ORIGINAL_DE: the folders with the original files (default work/discs/{nl,de})
// The game's archives (.IMG with an index, .IND) are cut at the borders of their entries, so that a picture, sound or
// film that both editions have is there once, and films can come later than the rest.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';

const root = join(import.meta.dirname, '..');
const out = join(root, 'build/data');
const editions = JSON.parse(readFileSync(join(root, 'tools/editions.json')));
const LARGEST = 1024 * 1024;    // of a pack, before gzip
const LATER = 1000 * 1000;      // an entry this large is a film, or music: a pack of its own, and it may come later

const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 16);

/** The entries of an archive: [{ name, at }]. Either 20 bytes of name and the place, or only the place. */
export function readIndex(data) {
  const count = data.readUInt16LE(0);
  const named = data.length === 2 + count * 24;
  if (!named && data.length !== 2 + count * 4) throw new Error('not an index');
  return Array.from({ length: count }, (_, i) => (named
    ? { name: data.toString('latin1', 2 + i * 24, 22 + i * 24).split('\0')[0], at: data.readUInt32LE(22 + i * 24) }
    : { name: String(i), at: data.readUInt32LE(2 + i * 4) }));
}

async function main() {
  mkdirSync(join(out, 'packs'), { recursive: true });
  const blobs = new Map();      // by hash: { data, users }
  const plans = [];
  for (const [id, { programs }] of Object.entries(editions)) {
    const folder = process.env[`ORIGINAL_${id.toUpperCase()}`] || join(root, 'work/discs', id);
    const there = new Map(readdirSync(folder).map((name) => [name.toUpperCase(), join(folder, name)]));
    const plan = { id, files: {}, programs };
    const cut = (name, borders) => {
      const data = readFileSync(there.get(name) || (() => { throw new Error(`${id}: ${name} is not there`); })());
      const at = [...new Set([0, ...borders, data.length])].sort((a, b) => a - b);
      plan.files[name] = at.slice(0, -1).map((from, i) => {
        const part = data.subarray(from, at[i + 1]);
        const key = hash(part);
        if (!blobs.has(key)) blobs.set(key, { data: part, users: new Set() });
        blobs.get(key).users.add(`${id} ${name}`);
        return key;
      });
    };
    for (const name of new Set(Object.values(programs).flat())) {
      if (name.includes('.')) {
        cut(name, []);
        continue;
      }
      cut(`${name}.IND`, []);
      cut(`${name}.IMG`, readIndex(readFileSync(there.get(`${name}.IND`))).map((e) => e.at));
    }
    plans.push(plan);
  }

  // What is used by the same files goes together, in the order of the archive.
  const kinds = new Map();
  for (const [key, blob] of blobs) {
    const large = blob.data.length > LATER;
    const kind = large ? key : [...blob.users].map((u) => u.replace(/\.IND$/, '.IMG')).sort().join('|');
    if (!kinds.has(kind)) kinds.set(kind, { keys: [], large });
    kinds.get(kind).keys.push(key);
  }
  const packs = [];
  for (const { keys, large } of kinds.values()) {
    let pack = null;
    for (const key of keys) {
      const blob = blobs.get(key);
      if (!pack || pack.length + blob.data.length > LARGEST) {
        pack = { keys: [], length: 0, large };
        packs.push(pack);
      }
      Object.assign(blob, { pack, offset: pack.length });
      pack.keys.push(key);
      pack.length += blob.data.length;
    }
  }
  const names = new Set();
  const deflate = promisify(gzip);
  await Promise.all(packs.map(async (pack) => {
    const data = Buffer.concat(pack.keys.map((key) => blobs.get(key).data));
    pack.file = `packs/${hash(data)}.gz`;
    names.add(pack.file);
    const path = join(out, pack.file);
    if (!existsSync(path)) writeFileSync(path, await deflate(data, { level: 9 }));     // the name says what is in it
    pack.size = statSync(path).size;
  }));
  for (const name of readdirSync(join(out, 'packs'))) if (!names.has(`packs/${name}`)) rmSync(join(out, 'packs', name));

  for (const plan of plans) {
    const mine = [...new Set(Object.values(plan.files).flat().map((key) => blobs.get(key).pack))];
    // Of a file: [length, pack, offset] for each part, and neighbours in a pack as one.
    const parts = (keys) => {
      const result = [];
      for (const key of keys) {
        const { pack, offset, data } = blobs.get(key);
        const last = result.at(-1);
        if (last && last[1] === mine.indexOf(pack) && last[2] + last[0] === offset) last[0] += data.length;
        else result.push([data.length, mine.indexOf(pack), offset]);
      }
      return result;
    };
    const files = Object.fromEntries(Object.entries(plan.files).map(([name, keys]) => [name, parts(keys)]));
    const packsOf = (program, large) => [...new Set(plan.programs[program]
      .flatMap((n) => (n.includes('.') ? [n] : [`${n}.IND`, `${n}.IMG`])).flatMap((n) => files[n].map((p) => p[1])))].filter((i) => mine[i].large === large);
    const manifest = {
      packs: mine.map(({ file, size, length }) => ({ file, size, bytes: length })),
      programs: Object.fromEntries(Object.keys(plan.programs).map((p) => [p, { first: packsOf(p, false), later: packsOf(p, true) }])),
      files,
    };
    writeFileSync(join(out, `${plan.id}.json`), JSON.stringify(manifest));
    const total = (list) => list.reduce((n, i) => n + manifest.packs[i].size, 0);
    console.log(`${plan.id}: ${mine.length} packs, ${total(mine.map((_, i) => i))} bytes`);
    for (const [name, { first, later }] of Object.entries(manifest.programs)) console.log(`  ${name}: ${total(first)} first, ${total(later)} later`);
  }
  console.log(`together: ${packs.length} packs, ${packs.reduce((n, p) => n + p.size, 0)} bytes`);
}

if (process.argv[1] === import.meta.filename) await main();
