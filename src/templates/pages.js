// One function per page type. Each returns the descriptor layout() takes.

import { html, raw } from './html.js';
import { ornament } from './layout.js';
import { head, indexList, section, schedule, splitLive, image, rel } from './parts.js';
import { STATUS_LABEL, CATEGORY_LABEL, CATEGORY_SINGULAR, formatDate, badges } from './format.js';
import * as ld from './jsonld.js';

const INDEX_DEFAULTS = {
  work: { title: 'Work', kicker: 'Instruments & software' },
  music: { title: 'Music', kicker: 'Releases' },
  live: { title: 'Live', kicker: 'Performances' },
};

// The optional content/pages/<collection>.md supplies an index page's title,
// description and intro; without it the defaults above are used.
function indexMeta(ctx, collection) {
  const page = ctx.data.pages[collection];
  const d = INDEX_DEFAULTS[collection];
  return {
    title: page?.title || d.title,
    kicker: page?.kicker || d.kicker,
    description: page?.description || ``,
    intro: page && ctx.body(page).trim() ? html`<div class="prose">${raw(ctx.body(page))}</div>\n` : '',
    scripts: page?.scripts || [],
    entry: page,
  };
}

const cardKicker = (e) => {
  const text = e.kicker || CATEGORY_SINGULAR[e.category] || '';
  const marks = badges(e).filter(Boolean);
  return text || marks.length ? html`<p class="kicker">${text}${marks}</p>\n` : '';
};

// ---- / -------------------------------------------------------------------
export function home(ctx) {
  const { data, site, today } = ctx;
  const page = data.pages.home;
  const featured = [...data.work, ...data.music].filter((e) => e.featured != null).sort((a, b) => a.featured - b.featured);
  const upcoming = splitLive(data.live, today).upcoming.slice(0, 5);

  const main = html`<div class="score" data-score aria-hidden="true"></div>
<section class="lede">
<h1 class="lede__title">${page.title}</h1>
<div class="lede__body prose">${raw(ctx.body(page))}</div>
</section>
${featured.length
      ? html`<section class="spotlight" aria-labelledby="spotlight-title">
<h2 class="section__title" id="spotlight-title">Selected work</h2>
${featured.map(
        (e, i) => html`<article class="card">
<a class="card__link" href="${e.url}">
${e.hero ? html`<figure class="card__figure">${image(ctx, e.hero, { lazy: i > 0 })}</figure>\n` : ''}${cardKicker(e)}<h3 class="card__title">${e.title}</h3>
<p class="card__summary">${e.description}</p>
</a>
</article>\n`,
      )}</section>\n`
      : ''}${upcoming.length
        ? html`${ornament('rule')}
<section class="bulletin" aria-labelledby="bulletin-title">
<h2 class="section__title" id="bulletin-title">Upcoming performances</h2>
${schedule(upcoming)}
<p class="bulletin__more"><a href="/live/">All performances</a></p>
</section>`
        : ''}`;

  return {
    title: page.title,
    fullTitle: page.title === site.title ? site.title : `${site.title} — ${page.title}`,
    description: page.description,
    url: '/',
    collection: 'home',
    slug: 'home',
    kind: 'home',
    image: page.hero,
    scripts: page.scripts,
    jsonld: [ld.website(site, ctx.abs), ...upcoming.map((e) => ld.event(e, ctx.abs))],
    main,
  };
}

// ---- /work/<slug>/, /music/<slug>/, /about/ ... -----------------------------
export function article(ctx, entry) {
  const list = ctx.data[entry.collection];
  const isPage = entry.collection === 'pages';
  // The list is newest first, so "next" is the older neighbour.
  const i = isPage ? -1 : list.indexOf(entry);
  const newer = i > 0 ? list[i - 1] : null;
  const older = i >= 0 && i < list.length - 1 ? list[i + 1] : null;

  const meta = [
    entry.year && ['Year', entry.year],
    entry.category && ['Format', CATEGORY_SINGULAR[entry.category]],
    entry.status && ['Status', STATUS_LABEL[entry.status]],
    entry.tags.length && ['Tags', entry.tags.join(', ')],
  ].filter(Boolean);

  const main = html`<article class="article">
${head({ kicker: entry.kicker, title: entry.title, deck: entry.description, meta, entry })}
${entry.hero
      ? html`<figure class="article__hero">${image(ctx, entry.hero, { lazy: false })}${entry.hero.caption ? html`<figcaption>${entry.hero.caption}</figcaption>` : ''}</figure>\n`
      : ''}
<div class="article__body prose">
${raw(ctx.body(entry))}</div>
${entry.links.length || newer || older
      ? html`<footer class="article__foot">
${entry.links.length
          ? html`<ul class="article__links">
${entry.links.map((l) => html`<li><a href="${l.href}"${rel(l.href)}>${l.label}</a></li>\n`)}</ul>\n`
          : ''}${newer || older
            ? html`<nav class="article__pager" aria-label="More ${entry.collection}">
${newer ? html`<a class="article__pager-link article__pager-link--prev" rel="prev" href="${newer.url}"><span class="article__pager-label">Previous</span> <span class="article__pager-title">${newer.title}</span></a>\n` : ''}${older ? html`<a class="article__pager-link article__pager-link--next" rel="next" href="${older.url}"><span class="article__pager-label">Next</span> <span class="article__pager-title">${older.title}</span></a>\n` : ''}</nav>\n`
            : ''}</footer>\n`
      : ''}</article>`;

  return {
    title: entry.title,
    description: entry.description,
    url: entry.url,
    collection: entry.collection,
    slug: entry.slug,
    kind: isPage ? 'page' : 'article',
    ogType: isPage ? 'website' : 'article',
    image: entry.hero,
    scripts: entry.scripts,
    noindex: entry.draft,
    jsonld: entry.collection === 'work' ? [ld.work(entry, ctx.abs)] : entry.collection === 'music' ? [ld.music(entry, ctx.abs)] : [],
    main,
  };
}

// ---- /work/, /music/ --------------------------------------------------------
const WORK_GROUPS = [
  { id: 'current', title: 'Current', match: (e) => e.status !== 'archive' },
  { id: 'archive', title: 'Archive', match: (e) => e.status === 'archive' },
];
const MUSIC_GROUPS = Object.entries(CATEGORY_LABEL).map(([category, title]) => ({
  id: title.toLowerCase(),
  title,
  match: (e) => e.category === category,
}));

export function index(ctx, collection) {
  const m = indexMeta(ctx, collection);
  const entries = ctx.data[collection];
  let n = 1;
  const sections = (collection === 'music' ? MUSIC_GROUPS : WORK_GROUPS)
    .map((g) => ({ ...g, entries: entries.filter(g.match) }))
    .filter((g) => g.entries.length)
    .map((g) => {
      const out = section({ id: g.id, title: g.title, body: indexList(g.entries, n, { covers: collection === 'music' ? ctx : null }) });
      n += g.entries.length;
      return html`${out}\n`;
    });

  return {
    title: m.title,
    description: m.description,
    url: `/${collection}/`,
    collection,
    slug: 'index',
    kind: 'index',
    scripts: m.scripts,
    main: html`${head({ kicker: m.kicker, title: m.title, deck: m.description, entry: m.entry })}
${m.intro}
${sections}`,
  };
}

// ---- /live/ ------------------------------------------------------------------
export function live(ctx) {
  const m = indexMeta(ctx, 'live');
  const { upcoming, past } = splitLive(ctx.data.live, ctx.today);
  const notes = Object.fromEntries(ctx.data.live.map((e) => [e.slug, ctx.body(e).trim()]));

  return {
    title: m.title,
    description: m.description,
    url: '/live/',
    collection: 'live',
    slug: 'index',
    kind: 'index',
    scripts: [...m.scripts, ...ctx.data.live.flatMap((e) => e.scripts)],
    jsonld: [...upcoming, ...past].map((e) => ld.event(e, ctx.abs)),
    main: html`${head({ kicker: m.kicker, title: m.title, deck: m.description, entry: m.entry })}
${m.intro}
${section({
      id: 'upcoming',
      title: 'Upcoming',
      body: upcoming.length ? schedule(upcoming, notes) : html`<p class="section__empty">No dates announced. Last updated ${formatDate(ctx.today)}.</p>`,
    })}
${past.length ? section({ id: 'past', title: 'Past', body: schedule(past, notes) }) : ''}`,
  };
}

// ---- /404.html -----------------------------------------------------------------
export function notFound(ctx) {
  const page = ctx.data.pages['404'];
  const title = page?.title || 'Page not found';
  const description = page?.description || 'There is nothing at this address.';
  return {
    title,
    description,
    url: '/404.html',
    collection: 'pages',
    slug: '404',
    kind: 'error',
    noindex: true,
    scripts: page?.scripts,
    main: html`<article class="article">
${head({ kicker: page?.kicker || 'Error 404', title, deck: description })}
<div class="article__body prose">
${page && ctx.body(page).trim() ? raw(ctx.body(page)) : html`<p><a href="/">Return to the front page</a>.</p>\n`}</div>
</article>`,
  };
}
