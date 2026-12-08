import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadContent, loadLocal, parseFrontmatter, prepare, ContentError } from './content.js';
import { validate } from './validate.js';
import { createMarkdown, injectEmbedFallbacks, slugify } from './markdown.js';
import { createSiteMap, extractUrls } from './links.js';
import { build } from './build.js';

const FIXTURE = 'lib/fixtures/content';
const site = { title: 'T', description: 'D', url: 'https://example.test' };
const home = { collection: 'pages', slug: 'home', file: 'pages/home.md', data: { title: 'Home', description: 'Home.' }, body: '' };
const entry = (collection, slug, data, body = '') => ({ collection, slug, file: `${collection}/${slug}.md`, data: { title: 'T', description: 'D', ...data }, body });
const messages = (list) => list.map((p) => `${p.file}: ${p.message}`).join('\n');
const check = (entries, opts) => validate({ site, entries: [home, ...entries] }, opts);

test('parseFrontmatter splits YAML from body and keeps dates as strings', () => {
  const { data, body } = parseFrontmatter('---\ntitle: A\ndate: 2018-01-01\n---\n\nBody\n');
  assert.deepEqual(data, { title: 'A', date: '2018-01-01' });
  assert.equal(body.trim(), 'Body');
  assert.deepEqual(parseFrontmatter('no frontmatter'), { data: {}, body: 'no frontmatter' });
});

test('fixture loads: drafts and _files left out, collections sorted newest first', async () => {
  const data = await loadContent(FIXTURE);
  assert.deepEqual(data.work.map((e) => e.slug), ['gadget', 'widget', 'relic']);
  assert.deepEqual(data.music.map((e) => e.slug), ['record', 'rework']);
  assert.equal(data.live.length, 2);
  assert.ok(!data.pages.residency && !data.pages._notes);
  assert.deepEqual(data.draftRoutes.sort(), ['/residency/', '/work/secret/']);
  assert.equal(data.work[1].url, '/work/widget/');
  assert.equal(data.site.contact, null, 'an empty contact placeholder prints nothing');

  const withDrafts = await loadContent(FIXTURE, { drafts: true });
  assert.ok(withDrafts.pages.residency.draft);
  assert.equal(withDrafts.work[0].slug, 'secret');
});

test('missing title and description fail, naming the file', () => {
  const { errors } = check([{ collection: 'work', slug: 'x', file: 'work/x.md', data: {}, body: '' }]);
  assert.match(messages(errors), /work\/x\.md: missing `title`/);
  assert.match(messages(errors), /work\/x\.md: missing `description`/);
});

test('unknown keys fail; collection-only keys say where they belong', () => {
  const { errors } = check([entry('work', 'x', { colour: 'red', venue: 'Hall' })]);
  assert.match(messages(errors), /unknown frontmatter key `colour`/);
  assert.match(messages(errors), /unknown frontmatter key `venue` \(only valid in live\)/);
});

test('a long description warns but does not fail', () => {
  const { errors, warnings } = check([entry('work', 'x', { description: 'x'.repeat(161) })]);
  assert.equal(errors.length, 0);
  assert.match(messages(warnings), /161 characters/);
});

test('field types, enums and per-collection requirements', () => {
  const { errors } = check([
    entry('work', 'a', { status: 'done', date: 'last year', featured: 'yes', hero: { src: '/media/a.png' } }),
    entry('music', 'b', {}),
    entry('live', 'c', { time: '8pm' }),
    entry('work', 'Bad Name', {}),
  ]);
  const text = messages(errors);
  for (const re of [/`status` must be one of/, /`date` must be an ISO date/, /`featured` must be a number/, /`hero\.alt` is required/, /music\/b\.md: missing `category`/, /live\/c\.md: missing `date`/, /`time` must be/, /lowercase letters, digits and hyphens/]) {
    assert.match(text, re);
  }
});

test('scripts must name an existing component', () => {
  const { errors } = check([entry('work', 'x', { scripts: ['media-embed', 'nope'] })], { components: ['media-embed'] });
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /src\/js\/components\/nope\.js does not exist/);
});

test('duplicate slugs fail, case-insensitively', () => {
  const { errors } = check([entry('work', 'euclip', {}), { ...entry('work', 'euclip', {}), file: 'work/euclip-copy.md' }]);
  assert.match(messages(errors), /duplicate slug "euclip" \(also work\/euclip\.md\)/);
});

test('problems in a draft only warn until drafts are built', () => {
  const broken = [entry('work', 'x', { draft: true, colour: 'red' })];
  assert.equal(check(broken).errors.length, 0);
  assert.match(messages(check(broken).warnings), /\(draft\) unknown frontmatter key/);
  assert.equal(check(broken, { drafts: true }).errors.length, 1);
  assert.throws(() => prepare({ site, entries: [home, ...broken] }, { drafts: true }), ContentError);
});

test('site.yml: title and description required, contact needs both halves, home.md required', () => {
  const { errors } = validate({ site: { contact: { label: 'Write', href: '' } }, siteFile: 'c/site.yml', entries: [] });
  const text = messages(errors);
  assert.match(text, /c\/site\.yml: missing `title`/);
  assert.match(text, /`contact` needs both/);
  assert.match(text, /c\/pages\/home\.md: missing/);
});

test('loadLocal reports unparseable frontmatter with the file name', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'content-'));
  await mkdir(join(dir, 'work'));
  await writeFile(join(dir, 'site.yml'), 'title: T\n');
  await writeFile(join(dir, 'work', 'bad.md'), '---\ntitle: [unclosed\n---\n');
  const raw = await loadLocal(dir);
  assert.equal(raw.problems.length, 1);
  assert.match(raw.problems[0].file, /work\/bad\.md$/);
  await rm(dir, { recursive: true });
});

test('markdown: figure, sized lazy images, wrapped tables, heading ids, external rel', () => {
  const md = createMarkdown({ contentDir: FIXTURE, siteHost: 'example.test' });
  const html = md.render(
    '## Programme note\n\n## Programme note\n\n![Alt text](/media/work/widget/shot.png "A *caption*")\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n[out](https://other.example/) [in](/work/) [self](https://example.test/work/)\n',
  );
  assert.match(html, /<h2 id="programme-note">/);
  assert.match(html, /<h2 id="programme-note-2">/);
  assert.match(html, /<figure class="figure"><img src="\/media\/work\/widget\/shot\.png" alt="Alt text" width="40" height="30" loading="lazy" decoding="async"><figcaption>A <em>caption<\/em><\/figcaption><\/figure>/);
  assert.match(html, /<div class="table-wrap" role="region" tabindex="0" aria-label="Table 1: A, B">\s*<table>/);
  assert.match(html, /<a href="https:\/\/other\.example\/" rel="noopener">out<\/a>/);
  assert.match(html, /<a href="\/work\/">in<\/a>/);
  assert.match(html, /<a href="https:\/\/example\.test\/work\/">self<\/a>/);
  assert.equal(slugify('Ünïcode & Symbols!'), 'unicode-symbols');
});

test('media-embed: fallback link injected, href derived for youtube only, comments ignored', () => {
  const errors = [];
  const out = injectEmbedFallbacks(
    '<p><media-embed provider="bandcamp" id="1" title="A &amp; B"\n href="https://x.bandcamp.com/album/a"></media-embed></p>\n' +
      '<media-embed provider="youtube" id="vid" title="V"></media-embed>\n' +
      '<!-- <media-embed provider="bandcamp"></media-embed> -->\n' +
      '<media-embed provider="soundcloud" id="9" title="S"></media-embed>',
    (m) => errors.push(m),
  );
  assert.match(out, /^<media-embed provider="bandcamp"[^>]*><a class="media-embed__link" href="https:\/\/x\.bandcamp\.com\/album\/a" rel="noopener">A &amp; B<\/a><\/media-embed>/);
  assert.match(out, /<media-embed provider="youtube" id="vid" title="V" href="https:\/\/www\.youtube\.com\/watch\?v=vid"><a class="media-embed__link" href="https:\/\/www\.youtube\.com\/watch\?v=vid"/);
  assert.match(out, /<!-- <media-embed provider="bandcamp"><\/media-embed> -->/);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /provider="soundcloud"> is missing `href`/);
});

test('link checker: routes, files, drafts, missing slash, relative paths', () => {
  const map = createSiteMap({ routes: ['/', '/work/', '/work/widget/'], draftRoutes: ['/residency/'], files: ['/feed.xml'], contentDir: FIXTURE, assetsDir: 'src/assets' });
  for (const ok of ['/', '/work/widget/#how', '/feed.xml', 'https://example.com', 'mailto:a@b.c', '#top', '/media/work/widget/shot.png', '../']) {
    assert.equal(map.check(ok, '/work/widget/'), null, ok);
  }
  assert.match(map.check('/work/widget'), /should end with a slash/);
  assert.match(map.check('/residency/'), /draft page/);
  assert.match(map.check('/media/work/widget/nope.png'), /does not exist/);
  assert.match(map.check('shot.png', '/work/widget/'), /resolved to \/work\/widget\/shot\.png/);
  assert.deepEqual(extractUrls(`<a href="/a">x</a><img src='/b.png'><p>href="/not-a-tag"</p>`).map((u) => u.url), ['/a', '/b.png']);
});

test('build: fixture site end to end', async (t) => {
  const out = await mkdtemp(join(tmpdir(), 'dist-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  const read = (p) => readFile(join(out, p), 'utf8');
  // css and art belong to the design agent and are covered by the real build.
  const silent = { log() {}, skipAssets: ['css', 'art'] };

  const result = await build({ contentDir: FIXTURE, outDir: out, today: '2026-12-07', ...silent });
  assert.deepEqual(result.pages, ['/', '/work/', '/music/', '/live/', '/work/gadget/', '/work/widget/', '/work/relic/', '/music/record/', '/music/rework/', '/about/', '/404.html']);

  const widget = await read('work/widget/index.html');
  assert.match(widget, /<body class="page page--work" data-slug="widget" data-kind="article">\n<a class="skip-link" href="#main">/);
  assert.match(widget, /<link rel="canonical" href="https:\/\/example\.test\/work\/widget\/">/);
  assert.match(widget, /"@type":"SoftwareApplication"/);
  assert.match(widget, /<script type="module" src="\/components\/media-embed\.js\?v=[0-9a-f]{8}"><\/script>/);
  assert.match(widget, /<figure class="article__hero"><img src="\/media\/work\/widget\/shot\.png" alt="A screenshot" width="40" height="30" fetchpriority="high"/);
  assert.equal(widget.match(/<h1\b/g).length, 1);
  assert.doesNotMatch(widget, /noindex/);
  assert.doesNotMatch(widget, /Residency|Secret/, 'drafts are not linked, even from the nav');

  const homePage = await read('index.html');
  assert.match(homePage, /<section class="spotlight"[\s\S]*Widget[\s\S]*Record/);
  assert.doesNotMatch(homePage, /class="bulletin"[\s\S]*Past show/);
  assert.match(homePage, /<section class="bulletin"[\s\S]*Future show/);

  const live = await read('live/index.html');
  assert.match(live, /id="upcoming"[\s\S]*Future show[\s\S]*id="past"[\s\S]*Past show/);
  assert.match(live, /<time class="schedule__date" datetime="2020">2020<\/time>/);
  assert.doesNotMatch(live, /1 Jun 2020|"startDate":"2020/);
  assert.match(live, /"startDate":"2030-01-02T20:00"/);

  assert.match(await read('music/index.html'), /id="albums"[\s\S]*Record[\s\S]*id="remixes"[\s\S]*Rework/);
  assert.match(await read('projects/index.html'), /http-equiv="refresh" content="0; url=\/work\/"/);
  assert.match(await read('404.html'), /Nothing here/);
  const sitemap = await read('sitemap.xml');
  assert.match(sitemap, /https:\/\/example\.test\/about\//);
  assert.doesNotMatch(sitemap, /secret|residency|404/);
  assert.match(await read('feed.xml'), /<title>Gadget<\/title>[\s\S]*<title>Record<\/title>[\s\S]*<title>Widget<\/title>/);
  assert.equal(await read('.nojekyll'), '');

  await build({ contentDir: FIXTURE, outDir: out, drafts: true, today: '2026-12-07', ...silent });
  const secret = await read('work/secret/index.html');
  assert.match(secret, /<meta name="robots" content="noindex">/);
  assert.match(secret, /<span class="badge badge--draft">Draft<\/span>/);
  assert.match(await read('index.html'), /href="\/residency\/"/);
  assert.equal(await read('robots.txt'), 'User-agent: *\nDisallow: /\n');
});
