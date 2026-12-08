// The build pipeline: content -> validated data -> HTML in the output dir.
// build.js is the command-line wrapper around this.

import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { loadContent, ContentError } from './content.js';
import { createMarkdown } from './markdown.js';
import { createSiteMap, extractUrls } from './links.js';
import { buildAssets, listComponents, ASSETS_DIR } from './assets.js';
import { applyBase, siteOrigin, withBase } from './paths.js';
import { feed, robots, sitemap } from './feeds.js';
import * as t from '../src/templates/index.js';

// Old SPA routes that must keep working. site.yml `redirects` can add more.
const REDIRECTS = { '/projects/': '/work/' };
const INDEX_INTROS = ['work', 'music', 'live']; // pages/<name>.md feed an index page, not their own route
const GENERATED = ['/feed.xml', '/sitemap.xml', '/robots.txt', '/styles.css', '/site.js', '/art.js'];

// "Today" in the build machine's time zone (CI sets TZ), for the /live/ split.
const localDate = () => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

// -> { pages: [route], warnings: [{ file?, message }] }. Throws ContentError
// (every problem names its file) or Error on anything that should stop a deploy.
export async function build({ contentDir = 'content', outDir = 'dist', drafts = false, today = localDate(), log = console.log, skipAssets = [] } = {}) {
  const warnings = [];
  const warn = (message, file) => warnings.push({ file, message });

  const components = await listComponents();
  const cname = existsSync('CNAME') ? (await readFile('CNAME', 'utf8')).trim() : '';
  const data = await loadContent(contentDir, { drafts, components, cname });
  warnings.push(...data.warnings);
  const { site } = data;

  // ---- what will exist ------------------------------------------------------
  const standalone = Object.values(data.pages).filter((p) => !['home', '404', ...INDEX_INTROS].includes(p.slug));
  const articles = [...data.work, ...data.music, ...standalone];
  const routes = ['/', '/work/', '/music/', '/live/', ...articles.map((e) => e.url)];
  const redirects = { ...REDIRECTS, ...site.redirects };
  // Drafts left out of this build: linking to one is an error, except from the
  // nav, where the item is simply dropped until the page is published.
  const { draftRoutes } = data;

  const siteMap = createSiteMap({ routes, draftRoutes, files: [...GENERATED, '/404.html', ...Object.keys(redirects)], contentDir, assetsDir: ASSETS_DIR });
  site.nav = site.nav.filter((item) => !draftRoutes.includes(item.href));

  // ---- render bodies, check every link --------------------------------------
  const problems = [];
  const md = createMarkdown({ contentDir, assetsDir: ASSETS_DIR, siteHost: site.url ? new URL(site.url).host : '' });
  const bodies = new Map();
  const checkAll = (file, urls, from) => {
    for (const url of new Set(urls)) {
      const message = siteMap.check(url, from);
      if (message) problems.push({ file, message });
    }
  };
  for (const entry of data.allEntries) {
    const report = (message, level = 'error') => (level === 'warn' ? warn(message, entry.file) : problems.push({ file: entry.file, message }));
    const html = md.render(entry.body, report);
    bodies.set(entry, html);
    checkAll(entry.file, [...extractUrls(html).map((u) => u.url), ...entry.links.map((l) => l.href), ...(entry.hero ? [entry.hero.src] : [])], entry.url);
  }
  checkAll(data.siteFile, [...site.nav, ...site.social, ...(site.contact ? [site.contact] : [])].map((l) => l.href), '/');
  for (const [from, to] of Object.entries(site.redirects)) {
    if (routes.includes(from)) problems.push({ file: data.siteFile, message: `redirect "${from}" would overwrite a real page` });
    checkAll(data.siteFile, [to], '/');
  }
  if (problems.length) throw new ContentError(problems, warnings);

  // ---- write ------------------------------------------------------------------
  // Built beside the output dir and swapped in at the end, so a dev server
  // never serves a half-written site and a failed build leaves the last good one.
  const tmp = `${outDir}.tmp`;
  await rm(tmp, { recursive: true, force: true });
  await mkdir(tmp, { recursive: true });
  try {
    if (existsSync(join(contentDir, 'media'))) await cp(join(contentDir, 'media'), join(tmp, 'media'), { recursive: true, filter: (src) => !src.endsWith('.DS_Store') });
    if (existsSync(ASSETS_DIR)) await cp(ASSETS_DIR, join(tmp, 'assets'), { recursive: true, filter: (src) => !src.endsWith('.DS_Store') });
    else warn(`${ASSETS_DIR}/ does not exist yet; /assets/ is empty`);
    if (!existsSync(join(ASSETS_DIR, 'favicon.svg'))) warn(`${ASSETS_DIR}/favicon.svg does not exist yet; every page links to it`);

    const used = [...new Set(data.allEntries.flatMap((e) => e.scripts))];
    const assets = await buildAssets(tmp, { components: used, dev: drafts, warn, skip: skipAssets });

    const origin = siteOrigin(site);
    const ctx = {
      site,
      data,
      assets,
      drafts,
      today,
      sizeOf: md.sizeOf,
      hasAsset: siteMap.hasAsset,
      abs: (path) => (/^https?:/.test(path) ? path : origin + withBase(path)),
      body: (entry) => bodies.get(entry) ?? '',
    };

    const write = async (route, html) => {
      const file = join(tmp, route.endsWith('/') ? `${route}index.html` : route);
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, applyBase(html));
    };

    await write('/', t.homePage(ctx));
    await write('/work/', t.indexPage(ctx, 'work'));
    await write('/music/', t.indexPage(ctx, 'music'));
    await write('/live/', t.livePage(ctx));
    for (const entry of articles) await write(entry.url, t.articlePage(ctx, entry));
    await write('/404.html', t.notFoundPage(ctx));
    for (const [from, to] of Object.entries(redirects)) {
      await write(from.endsWith('/') || /\.html$/.test(from) ? from : `${from}/`, t.redirectPage(ctx, to));
    }

    const indexable = routes.filter((r) => !articles.find((e) => e.url === r)?.draft);
    await writeFile(join(tmp, 'sitemap.xml'), sitemap(site, indexable));
    await writeFile(join(tmp, 'robots.txt'), robots(site, { noindex: drafts }));
    await writeFile(join(tmp, 'feed.xml'), feed(site, [...data.work, ...data.music].filter((e) => !e.draft)));
    await writeFile(join(tmp, '.nojekyll', ), ''); // GitHub Pages: serve files as-is
    if (cname) await writeFile(join(tmp, 'CNAME'), `${cname}\n`);

    await rm(outDir, { recursive: true, force: true });
    await rename(tmp, outDir);
  } catch (err) {
    await rm(tmp, { recursive: true, force: true });
    throw err;
  }

  log(`built ${routes.length + 1} pages into ${outDir}/: ${data.work.length} work, ${data.music.length} music, ${data.live.length} live${drafts ? ' (drafts included)' : ''}`);
  return { pages: [...routes, '/404.html'], redirects: Object.keys(redirects), warnings };
}

export { ContentError };
