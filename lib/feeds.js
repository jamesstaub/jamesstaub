// sitemap.xml, robots.txt and the RSS feed.

import { withBase, siteOrigin } from './paths.js';

const x = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);

export function sitemap(site, routes) {
  const base = siteOrigin(site);
  const urls = routes.map((r) => `  <url><loc>${x(base + withBase(r))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export const robots = (site, { noindex = false } = {}) =>
  noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\nSitemap: ${siteOrigin(site)}${withBase('/sitemap.xml')}\n`;

// RSS 2.0 of work and music entries, newest first.
export function feed(site, entries) {
  const base = siteOrigin(site);
  const abs = (p) => base + withBase(p);
  const items = [...entries]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .map((e) => {
      const date = e.date ? `\n      <pubDate>${new Date(`${e.date}T12:00:00Z`).toUTCString()}</pubDate>` : '';
      const cats = [e.collection, ...e.tags].map((t) => `\n      <category>${x(t)}</category>`).join('');
      return `    <item>\n      <title>${x(e.title)}</title>\n      <link>${x(abs(e.url))}</link>\n      <guid isPermaLink="true">${x(abs(e.url))}</guid>${date}\n      <description>${x(e.description)}</description>${cats}\n    </item>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${x(site.title)}</title>
    <link>${x(abs('/'))}</link>
    <description>${x(site.description)}</description>
    <language>${x(site.language)}</language>
    <atom:link href="${x(abs('/feed.xml'))}" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}
