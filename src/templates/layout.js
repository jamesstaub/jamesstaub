// The page shell: <head>, masthead, main, colophon. Every page goes through
// here. Class names and structure are the markup contract in CLAUDE.md; do not
// change one without changing the other.

import { html, raw, attr, jsonScript } from './html.js';
import { person } from './jsonld.js';

// Paper and ink for the browser chrome. Keep in step with the stylesheet.
const THEME_COLOR = { light: '#f0e9d8', dark: '#111822' }; // --paper in src/styles/tokens.css

const DEFAULT_NAV = [
  { label: 'Work', href: '/work/' },
  { label: 'Music', href: '/music/' },
  { label: 'Live', href: '/live/' },
  { label: 'About', href: '/about/' },
];

// aria-current="page" on the exact page, "true" on the section it sits in.
const current = (href, url) => (href === url ? 'page' : href !== '/' && url.startsWith(href) ? 'true' : null);

export const ornament = (name) => html`<div class="ornament" data-ornament="${name}" aria-hidden="true"></div>`;

// page: { title, description, url, collection, slug, kind, main,
//         ogType?, image?: { src, alt }, jsonld?: [], scripts?: [], noindex? }
export function layout(ctx, page) {
  const { site, assets, abs } = ctx;
  const nav = site.nav.length ? site.nav : DEFAULT_NAV;
  const fullTitle = page.fullTitle || (page.title && page.title !== site.title ? `${page.title} — ${site.title}` : site.title);
  const image = page.image || (ctx.hasAsset('/assets/og.png') ? { src: '/assets/og.png', alt: site.title } : null);
  const canonical = abs(page.url);
  const scripts = [assets.site, assets.art, ...(page.scripts || []).map((name) => assets.components[name])].filter(Boolean);
  const jsonld = [person(site, abs), ...(page.jsonld || [])];
  const noindex = page.noindex || ctx.drafts;
  const dateline = [site.tagline, site.location].filter(Boolean).join(' · ');

  return html`<!doctype html>
<html lang="${site.language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${fullTitle}</title>
<meta name="description" content="${page.description}">
${noindex ? raw('<meta name="robots" content="noindex">\n') : ''}<link rel="canonical" href="${canonical}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="${THEME_COLOR.light}" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="${THEME_COLOR.dark}" media="(prefers-color-scheme: dark)">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="alternate" type="application/rss+xml" title="${site.title}" href="/feed.xml">
<meta property="og:site_name" content="${site.title}">
<meta property="og:type" content="${page.ogType || 'website'}">
<meta property="og:title" content="${page.title || site.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${canonical}">
${image ? html`<meta property="og:image" content="${abs(image.src)}">\n<meta property="og:image:alt" content="${image.alt}">\n` : ''}<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}">
${assets.css ? html`<link rel="stylesheet" href="${assets.css}">\n` : ''}${scripts.map((src) => html`<script type="module" src="${src}"></script>\n`)}${jsonld.map((data) => html`<script type="application/ld+json">${jsonScript(data)}</script>\n`)}</head>
<body class="page page--${page.collection}" data-slug="${page.slug}" data-kind="${page.kind}">
<a class="skip-link" href="#main">Skip to content</a>
<header class="masthead">
<a class="masthead__title" href="/"${attr('aria-current', page.url === '/' ? 'page' : null)}>${site.title}</a>
${dateline ? html`<p class="masthead__dateline">${dateline}</p>\n` : ''}<nav class="masthead__nav" aria-label="Main">
<ul>
${nav.map((item) => html`<li><a href="${item.href}"${attr('aria-current', current(item.href, page.url))}>${item.label}</a></li>\n`)}</ul>
</nav>
${ornament('masthead')}
</header>
<main id="main">
${page.main}
</main>
<footer class="colophon">
${ornament('colophon')}
<ul class="colophon__links">
${site.social.map((s) => html`<li><a href="${s.href}" rel="me noopener">${s.label}</a></li>\n`)}${site.contact ? html`<li><a href="${site.contact.href}">${site.contact.label}</a></li>\n` : ''}<li><a href="/feed.xml">RSS</a></li>
</ul>
<p class="colophon__note">${site.colophon || `© ${ctx.today.slice(0, 4)} ${site.author}`}</p>
</footer>
</body>
</html>
`;
}

// A page that only exists to forward an old URL.
export function redirect(ctx, to) {
  const target = /^https?:/.test(to) ? to : ctx.abs(to);
  return html`<!doctype html>
<html lang="${ctx.site.language}">
<head>
<meta charset="utf-8">
<title>Moved — ${ctx.site.title}</title>
<meta name="robots" content="noindex">
<link rel="canonical" href="${target}">
<meta http-equiv="refresh" content="0; url=${to}">
</head>
<body>
<p>This page has moved to <a href="${to}">${target}</a>.</p>
</body>
</html>
`;
}
