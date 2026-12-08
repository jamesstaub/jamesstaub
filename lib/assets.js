// CSS and JS bundling. One esbuild call per entry so a missing or broken
// entry is reported on its own.

import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { build } from 'esbuild';
import { BASE_PATH } from './paths.js';

export const SRC = 'src';
export const ASSETS_DIR = join(SRC, 'assets');
export const COMPONENTS_DIR = join(SRC, 'js', 'components');

// Names usable in a page's `scripts:` frontmatter. Files starting with an
// uppercase letter (BaseElement.js) are shared classes, not page modules.
export async function listComponents(dir = COMPONENTS_DIR) {
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((n) => /^[a-z0-9][\w-]*\.js$/.test(n)).map((n) => n.slice(0, -3)).sort();
}

// url(...) in CSS is never inlined or copied by the bundler: fonts and
// textures are served from /assets/. A relative url() that points into
// src/assets is rewritten to its served path; anything else is left alone.
const cssUrls = {
  name: 'css-urls',
  setup(b) {
    b.onResolve({ filter: /.*/ }, (args) => {
      if (args.kind !== 'url-token') return null;
      if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(args.path)) return { path: args.path.startsWith('/') && !args.path.startsWith('//') ? BASE_PATH + args.path : args.path, external: true };
      const abs = resolve(args.resolveDir, args.path.split(/[?#]/)[0]);
      const root = resolve(ASSETS_DIR) + sep;
      if (abs.startsWith(root)) return { path: `${BASE_PATH}/assets/${relative(root, abs).split(sep).join('/')}`, external: true };
      return { errors: [{ text: `url(${args.path}) must point into src/assets/ (served at /assets/)` }] };
    });
  },
};

async function bundle(entry, outfile, { dev }) {
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2022', 'chrome109', 'firefox115', 'safari16'],
    sourcemap: dev ? 'inline' : false,
    legalComments: 'none',
    logLevel: 'silent',
    plugins: entry.endsWith('.css') ? [cssUrls] : [],
  });
  const hash = createHash('sha256').update(await readFile(outfile)).digest('hex').slice(0, 8);
  return hash;
}

// -> { css, site, art, components: { name: url } } where each value is the
// served URL with a content hash for cache busting, or null when the entry
// does not exist yet (warned, not fatal: other agents own some entries).
export async function buildAssets(out, { components = [], dev = false, warn = console.warn, skip = [] } = {}) {
  const entries = [
    ['css', join(SRC, 'styles', 'main.css'), 'styles.css'],
    ['site', join(SRC, 'js', 'site.js'), 'site.js'],
    ['art', join(SRC, 'js', 'art.js'), 'art.js'],
    ...components.map((name) => [`components/${name}`, join(COMPONENTS_DIR, `${name}.js`), `components/${name}.js`]),
  ];
  const urls = { css: null, site: null, art: null, components: {} };
  await Promise.all(
    entries.filter(([key]) => !skip.includes(key)).map(async ([key, entry, file]) => {
      if (!existsSync(entry)) return warn(`${entry} does not exist yet; /${file} skipped`);
      let hash;
      try {
        hash = await bundle(entry, join(out, file), { dev });
      } catch (err) {
        const first = err.errors?.[0];
        const where = first?.location ? `${first.location.file}:${first.location.line}: ` : `${entry}: `;
        throw new Error(`${where}${first?.text || err.message}`);
      }
      const url = `/${file}?v=${hash}`;
      if (key.startsWith('components/')) urls.components[key.slice('components/'.length)] = url;
      else urls[key] = url;
    }),
  );
  return urls;
}
