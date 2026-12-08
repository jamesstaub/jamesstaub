// The one door content comes through.
//
// `loadContent()` returns the normalized site data every template works from:
//
//   { site, pages: { home, about, ... }, work: [], music: [], live: [],
//     contentDir, warnings: [] }
//
// Today the raw entries come from Markdown files (`loadLocal`). A different
// source, e.g. a Google Sheet, only has to produce the same raw shape
//   { site: {...}, entries: [{ collection, slug, file, data, body }] }
// and hand it to `prepare()`; validation, normalization and everything
// downstream stay the same.

import { readFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { validate, ContentError } from './validate.js';

export const COLLECTIONS = ['pages', 'work', 'music', 'live'];

// Splits "---\nyaml\n---\nbody". A file with no frontmatter is all body.
export function parseFrontmatter(text) {
  const m = /^﻿?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return { data: {}, body: text };
  const data = parseYaml(m[1]) ?? {};
  if (typeof data !== 'object' || Array.isArray(data)) throw new Error('frontmatter must be a YAML mapping');
  return { data, body: text.slice(m[0].length) };
}

// Reads content/site.yml and content/<collection>/*.md into raw entries.
export async function loadLocal(dir = 'content') {
  const problems = [];
  const rel = (p) => relative(process.cwd(), p) || p;

  let site = {};
  const siteFile = join(dir, 'site.yml');
  if (!existsSync(siteFile)) {
    problems.push({ file: rel(siteFile), message: 'missing (site title, url, nav, social, contact live here)' });
  } else {
    try {
      site = parseYaml(await readFile(siteFile, 'utf8')) ?? {};
    } catch (err) {
      problems.push({ file: rel(siteFile), message: `invalid YAML: ${err.message.split('\n')[0]}` });
    }
  }

  const entries = [];
  for (const collection of COLLECTIONS) {
    const cdir = join(dir, collection);
    if (!existsSync(cdir)) continue;
    const names = (await readdir(cdir)).filter((n) => n.endsWith('.md') && !n.startsWith('_')) // _template.md etc. are never content.sort();
    for (const name of names) {
      const file = rel(join(cdir, name));
      try {
        const { data, body } = parseFrontmatter(await readFile(join(cdir, name), 'utf8'));
        entries.push({ collection, slug: name.slice(0, -3), file, data, body });
      } catch (err) {
        problems.push({ file, message: `invalid frontmatter: ${err.message.split('\n')[0]}` });
      }
    }
  }
  return { site, siteFile: rel(siteFile), entries, problems };
}

const byDate = (a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title);

export const routeFor = (collection, slug) => {
  if (collection === 'pages') {
    if (slug === 'home') return '/';
    if (slug === '404') return '/404.html';
    return `/${slug}/`; // includes the optional index intros: work, music, live
  }
  return collection === 'live' ? '/live/' : `/${collection}/${slug}/`;
};

function normalizeEntry({ collection, slug, file, data, body }) {
  const d = data;
  return {
    collection,
    slug,
    file,
    url: routeFor(collection, slug),
    title: String(d.title ?? ''),
    description: String(d.description ?? ''),
    kicker: d.kicker ? String(d.kicker) : '',
    year: d.year != null ? String(d.year) : '',
    date: d.date ? String(d.date) : '',
    status: d.status || '',
    featured: typeof d.featured === 'number' ? d.featured : null,
    draft: d.draft === true,
    tags: (d.tags || []).map(String),
    links: (d.links || []).map((l) => ({ label: String(l.label), href: String(l.href) })),
    hero: d.hero ? { src: String(d.hero.src), alt: String(d.hero.alt ?? ''), caption: d.hero.caption ? String(d.hero.caption) : '' } : null,
    scripts: (d.scripts || []).map(String),
    schema: d.schema || '',
    category: d.category || '',
    venue: d.venue ? String(d.venue) : '',
    city: d.city ? String(d.city) : '',
    with: d.with ? String(d.with) : '',
    time: d.time != null ? String(d.time) : '',
    dateDisplay: d.date_display != null ? String(d.date_display) : '',
    body: body || '',
  };
}

function normalizeSite(site, cname) {
  const list = (v) => (Array.isArray(v) ? v : []).map((l) => ({ label: String(l.label), href: String(l.href) }));
  return {
    ...site,
    title: String(site.title ?? ''),
    description: String(site.description ?? ''),
    url: String(site.url || (cname ? `https://${cname}` : '')).replace(/\/+$/, ''),
    author: String(site.author || site.title || ''),
    language: String(site.language || 'en'),
    tagline: site.tagline ? String(site.tagline) : '',
    location: site.location ? String(site.location) : '',
    nav: list(site.nav),
    social: list(site.social),
    // { label, href } or null. An empty placeholder in site.yml prints nothing.
    contact: site.contact?.label && site.contact?.href ? { label: String(site.contact.label), href: String(site.contact.href) } : null,
    colophon: site.colophon ? String(site.colophon) : '',
    redirects: site.redirects && typeof site.redirects === 'object' ? site.redirects : {},
  };
}

// Validates raw entries and shapes them for the templates. Throws a
// ContentError listing every problem (each names its file) when any is fatal.
// Without `drafts`, draft entries are dropped and their problems only warn.
export function prepare(raw, { drafts = false, components = null, cname = '' } = {}) {
  const { errors, warnings } = validate(raw, { drafts, components });
  errors.unshift(...(raw.problems || []));
  if (errors.length) throw new ContentError(errors, warnings);

  const entries = raw.entries.map(normalizeEntry).filter((e) => drafts || !e.draft);
  const of = (c) => entries.filter((e) => e.collection === c);
  return {
    site: normalizeSite(raw.site, cname),
    siteFile: raw.siteFile || 'content/site.yml',
    pages: Object.fromEntries(of('pages').map((p) => [p.slug, p])),
    work: of('work').sort(byDate),
    music: of('music').sort(byDate),
    live: of('live').sort(byDate),
    allEntries: entries,
    // Routes of drafts left out of this build (live entries have no page of their own).
    draftRoutes: drafts ? [] : raw.entries.filter((e) => e.data?.draft === true && e.collection !== 'live').map((e) => routeFor(e.collection, e.slug)),
    drafts,
    warnings,
  };
}

export async function loadContent(dir = 'content', options = {}) {
  const data = prepare(await loadLocal(dir), options);
  data.contentDir = dir;
  return data;
}

export { ContentError };
