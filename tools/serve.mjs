#!/usr/bin/env node
// Static file server for the game with byte ranges and the right types.
//   node tools/serve.mjs [folder]  (PORT, default 4180; the folder is dist/web)
import { createServer } from 'node:http';
import { createReadStream, statSync, existsSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.map': 'application/json', '.ico': 'image/x-icon',
  '.ttf': 'font/ttf', '.gz': 'application/octet-stream', '.m4a': 'audio/mp4', '.opus': 'audio/ogg',
};

function resolve(root, url) {
  const path = decodeURIComponent(new URL(url, 'http://x').pathname);
  const full = normalize(join(root, path));
  if (!full.startsWith(root + sep) && full !== root) return null;
  if (!existsSync(full)) return null;
  if (!statSync(full).isDirectory()) return full;
  const index = join(full, 'index.html');
  return existsSync(index) ? index : null;
}

/** Serves a folder on this computer only. Gives { url, close, requests }. */
export function serve(folder, port = 0) {
  const root = normalize(folder).replace(/\/$/, '');
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.url);
    answer(root, req, res);
  });
  return new Promise((done) => {
    server.listen(port, '127.0.0.1', () => done({ url: `http://127.0.0.1:${server.address().port}/`, requests, close: () => server.close() }));
  });
}

function answer(root, req, res) {
  const file = resolve(root, req.url);
  if (!file) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  const size = statSync(file).size;
  const headers = {
    'Content-Type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-cache',
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range) {
    const start = range[1] ? Number(range[1]) : size - Number(range[2]);
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      res.writeHead(416, { 'Content-Range': `bytes */${size}` });
      res.end();
      return;
    }
    res.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${size}` });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file, { start, end }).pipe(res);
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': size });
  if (req.method === 'HEAD') res.end();
  else createReadStream(file).pipe(res);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2] || fileURLToPath(new URL('../dist/web', import.meta.url));
  console.log((await serve(folder, Number(process.env.PORT || 4180))).url);
}
