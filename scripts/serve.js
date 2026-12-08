// Tiny static server for previewing dist/ locally. No dependencies.
// Behaves like GitHub Pages where it matters: /dir -> /dir/ redirect,
// /dir/ serves index.html, and anything missing gets 404.html with a 404.
//   node scripts/serve.js            (PORT=4400, ROOT=dist)

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_PORT = 4400;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
  '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
};

export function serve({ root = 'dist', port = DEFAULT_PORT } = {}) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    try {
      if (!path.endsWith('/') && (await stat(join(root, path)).catch(() => null))?.isDirectory()) {
        res.writeHead(301, { Location: `${path}/${url.search}` });
        return res.end();
      }
      if (path.endsWith('/')) path += 'index.html';
      const body = await readFile(join(root, path));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(body);
    } catch {
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      res.end(await readFile(join(root, '404.html')).catch(() => 'Not found'));
    }
  });
  server.listen(port, () => console.log(`http://localhost:${port}`));
  return server;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  serve({ root: process.env.ROOT || 'dist', port: Number(process.env.PORT) || DEFAULT_PORT });
}
