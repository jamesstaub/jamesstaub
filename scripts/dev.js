// npm run dev: build with drafts, serve dist/, rebuild when content/ or src/
// changes. Each build runs in a fresh `node build.js` so edits to templates
// and lib/ are picked up too. A failed build prints its problems and leaves
// the last good dist/ being served.

import { spawn } from 'node:child_process';
import { existsSync, watch } from 'node:fs';
import { serve, DEFAULT_PORT } from './serve.js';

const contentDir = process.env.CONTENT_DIR || 'content';
const outDir = process.env.OUT_DIR || 'dist';

let running = false;
let queued = false;
function rebuild() {
  if (running) return void (queued = true);
  running = true;
  const started = Date.now();
  spawn(process.execPath, ['build.js', '--drafts', '--content', contentDir, '--out', outDir], { stdio: 'inherit' }).on('exit', (code) => {
    running = false;
    console.log(code === 0 ? `ok in ${Date.now() - started} ms` : 'build failed; still serving the last good build');
    if (queued) {
      queued = false;
      rebuild();
    }
  });
}

let timer;
for (const dir of [contentDir, 'src', 'lib']) {
  if (!existsSync(dir)) continue;
  watch(dir, { recursive: true }, (_event, file) => {
    if (file && /(^|\/)\.|~$/.test(file)) return; // dotfiles, editor backups
    clearTimeout(timer);
    timer = setTimeout(rebuild, 120);
  });
}

rebuild();
serve({ root: outDir, port: Number(process.env.PORT) || DEFAULT_PORT });
