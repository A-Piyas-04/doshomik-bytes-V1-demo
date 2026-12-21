// Serves the exported demo (dist/) the way vercel.json does, to check a build before deploying:
// share-link redirects, files with Range support (video seeking), a 404 for a missing file under
// the asset folders, and the app's page for every other path. (`expo serve` has no such fallback:
// reloading a deep link there answers 404.)
//
//   node tools/serve.mjs [dist folder] [port]      (or: pnpm serve)
import { createReadStream, existsSync, statSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.resolve(ROOT, process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 4173);
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error(`No build in ${dist}: run pnpm build first.`);
  process.exit(1);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
/** vercel.json `redirects`. */
const REDIRECTS = [
  [/^\/p\/([^/]+)$/, '/post/$1'],
  [/^\/papers\/([^/]+)$/, '/paper/$1'],
  [/^\/courses\/([^/]+)$/, '/course/$1'],
];
/** vercel.json `rewrites` leaves these alone: a missing file there is a 404, not the app. */
const ASSET_FOLDERS = /^\/(_expo|assets|media|demo-data)\//;

function send(req, res, file, status = 200) {
  const size = statSync(file).size;
  const type = TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range && status === 200 && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      res.writeHead(416, { 'content-range': `bytes */${size}` });
      return res.end();
    }
    res.writeHead(206, { 'content-type': type, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes' });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(status, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400);
      return res.end('Bad request');
    }
    for (const [pattern, to] of REDIRECTS) {
      if (pattern.test(pathname)) {
        res.writeHead(308, { location: pathname.replace(pattern, to) + url.search });
        return res.end();
      }
    }
    const file = path.join(dist, pathname);
    const inside = file === dist || file.startsWith(dist + path.sep);
    if (inside && existsSync(file) && statSync(file).isFile()) return send(req, res, file);
    if (ASSET_FOLDERS.test(pathname)) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      return res.end('Not found');
    }
    send(req, res, path.join(dist, 'index.html'));
  })
  .listen(port, () => console.log(`Demo build: http://localhost:${port}  (${dist})`));
