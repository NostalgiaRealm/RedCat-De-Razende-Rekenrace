// The files of the original programs. tools/build-assets.mjs put them in packs, shared by the editions. A program asks
// for a piece of a file (port/platform/host_web.c); what isn't here yet is fetched while the program waits.
import { fetchOk } from '../fetch-retry.js';

async function unpack(response, onBytes) {
  const reader = response.body.getReader();
  const counted = new ReadableStream({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) controller.close();
      else {
        onBytes(value.length);
        controller.enqueue(value);
      }
    },
  });
  return new Uint8Array(await new Response(counted.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export class GameFiles {
  /** base: the address of the data folder. */
  constructor(base, manifest) {
    this.base = base;
    this.manifest = manifest;
    this.packs = manifest.packs.map(() => ({ data: null, loading: null, received: 0, error: null }));
    this.files = new Map(Object.entries(manifest.files).map(([name, parts]) => {
      let at = 0;
      const list = parts.map(([length, pack, offset]) => {
        const part = { at, length, pack, offset };
        at += length;
        return part;
      });
      return [name, { size: at, parts: list }];
    }));
    this.onError = null;
  }

  static async open(base, name) {
    return new GameFiles(base, await (await fetchOk(base + name)).json());
  }

  load(index, quiet = false) {
    const pack = this.packs[index];
    const { file, bytes } = this.manifest.packs[index];
    if (pack.data) return Promise.resolve(pack.data);
    if (!pack.loading) {
      pack.error = null;
      pack.loading = (async () => {
        for (let attempt = 0; ; attempt++) {
          pack.received = 0;
          try {
            const data = await unpack(await fetchOk(this.base + file, quiet ? { priority: 'low' } : {}, { quiet }), (n) => { pack.received += n; });
            if (data.length !== bytes) throw new Error(`${file}: ${data.length} bytes instead of ${bytes}`);
            pack.data = data;
            return data;
          } catch (error) {
            if (attempt >= 2) throw error;
            await new Promise((resolve) => { setTimeout(resolve, 1000 * 2 ** attempt); });
          }
        }
      })();
      pack.loading.catch((error) => { pack.error = error; }).finally(() => { pack.loading = null; });
    }
    return pack.loading;
  }

  /** The packs a program needs from the start, or those of its films and music. */
  packsOf(program, part = 'first') {
    return this.manifest.programs[program][part];
  }

  /** How much of these packs is there, 0 to 1. */
  progress(packs) {
    let all = 0;
    let there = 0;
    for (const index of packs) {
      const { size } = this.manifest.packs[index];
      all += size;
      there += this.packs[index].data ? size : Math.min(this.packs[index].received, size);
    }
    return all ? there / all : 1;
  }

  /** Fetches packs before they are needed, one at a time and out of the way of the others. */
  async prefetch(packs) {
    for (const index of packs) {
      try {
        await this.load(index, true);
      } catch {
        return;     // it comes when it is needed
      }
    }
  }

  /** Forgets everything but these packs. */
  keep(packs) {
    const wanted = new Set(packs);
    this.packs.forEach((pack, i) => { if (!wanted.has(i)) pack.data = null; });
  }

  size(name) {
    return this.files.get(name)?.size ?? -1;
  }

  /** The packs under n bytes of a file, from at. */
  needed(name, at, n) {
    return this.files.get(name).parts.filter((p) => p.at < at + n && p.at + p.length > at).map((p) => p.pack);
  }

  /** n bytes of a file, or null when they are not here yet. */
  read(name, at, n) {
    const parts = this.files.get(name).parts.filter((p) => p.at < at + n && p.at + p.length > at);
    if (parts.some((p) => !this.packs[p.pack].data)) return null;
    const pieces = parts.map((p) => {
      const from = Math.max(0, at - p.at);
      return this.packs[p.pack].data.subarray(p.offset + from, p.offset + Math.min(p.length, at + n - p.at));
    });
    if (pieces.length === 1) return pieces[0];
    const all = new Uint8Array(pieces.reduce((sum, p) => sum + p.length, 0));
    pieces.reduce((to, p) => { all.set(p, to); return to + p.length; }, 0);
    return all;
  }
}
