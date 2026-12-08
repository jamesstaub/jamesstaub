// Markdown -> HTML, with the handful of house rules from CLAUDE.md:
//   - raw HTML passes through (iframes, custom elements, hand-written tables)
//   - h2..h6 get stable id anchors
//   - an image alone in a paragraph becomes <figure>, its "title" the caption
//   - every local image gets width/height, loading="lazy", decoding="async"
//   - tables are wrapped in a focusable, labelled, scrollable div.table-wrap
//   - external links get rel="noopener"
//   - <media-embed> gets its no-JS fallback link injected

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import MarkdownIt from 'markdown-it';
import { imageSize } from 'image-size';
import { isExternal } from './paths.js';

export const escapeHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const slugify = (s) =>
  String(s)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const EMBED_PROVIDERS = ['bandcamp', 'youtube', 'soundcloud'];

// "/media/work/x/a.png" -> file on disk, or null for anything not ours.
export function localFile(src, { contentDir, assetsDir }) {
  const path = decodeURIComponent(String(src).split(/[?#]/)[0]);
  if (path.startsWith('/media/')) return join(contentDir, path);
  if (path.startsWith('/assets/')) return join(assetsDir, path.slice('/assets/'.length));
  return null;
}

// -> { width, height } or null (missing file, remote image, unknown format).
export function createImageSizer(roots) {
  const cache = new Map();
  return (src) => {
    if (cache.has(src)) return cache.get(src);
    let size = null;
    const file = localFile(src, roots);
    if (file) {
      try {
        const { width, height } = imageSize(readFileSync(file));
        if (width && height) size = { width, height };
      } catch {
        // Missing or unreadable: the link checker reports it with the file name.
      }
    }
    cache.set(src, size);
    return size;
  };
}

// <img> attributes shared by Markdown images and the templates' hero/card images.
export function imgTag({ src, alt = '', size, lazy = true, className = '' }) {
  return (
    `<img${className ? ` class="${className}"` : ''} src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"` +
    (size ? ` width="${size.width}" height="${size.height}"` : '') +
    (lazy ? ' loading="lazy"' : ' fetchpriority="high"') +
    ' decoding="async">'
  );
}

const unescapeHtml = (s) =>
  s.replace(/&(amp|lt|gt|quot|apos|#39|#x27);/gi, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", '#x27': "'" })[e.toLowerCase()]);

const attrsOf = (tag) => {
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z_:][-\w:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    out[m[1].toLowerCase()] = unescapeHtml(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
};

// Gives every <media-embed> a plain link inside it, so the page is complete
// before (or without) site.js. Reports embeds the client could not activate.
export function injectEmbedFallbacks(html, report = () => {}) {
  // Split on HTML comments so a commented-out example is left alone.
  return html
    .split(/(<!--[\s\S]*?-->)/)
    .map((part) => (part.startsWith('<!--') ? part : injectInto(part, report)))
    .join('');
}

function injectInto(html, report) {
  return html.replace(/(<p>\s*)?<media-embed\b([^>]*)>([\s\S]*?)<\/media-embed>(\s*<\/p>)?/g, (all, open, rawAttrs, inner, close) => {
    const a = attrsOf(rawAttrs);
    if (!EMBED_PROVIDERS.includes(a.provider)) report(`<media-embed> needs provider="${EMBED_PROVIDERS.join('|')}" (got ${JSON.stringify(a.provider ?? '')})`);
    for (const k of ['id', 'title']) if (!a[k]) report(`<media-embed> is missing \`${k}\``);
    // The no-JS link. Only YouTube ids map to a public URL; the others must say.
    let href = a.href;
    if (!href && a.provider === 'youtube' && a.id) href = `https://www.youtube.com/watch?v=${encodeURIComponent(a.id)}`;
    if (!href) report(`<media-embed provider="${a.provider ?? ''}"> is missing \`href\` (the link shown before the player loads)`);
    if (a.provider === 'soundcloud' && a.kind && !['tracks', 'playlists'].includes(a.kind)) report('<media-embed provider="soundcloud"> `kind` must be tracks or playlists');
    const fallback = inner.trim()
      ? inner
      : `<a class="media-embed__link" href="${escapeHtml(href || '#')}" rel="noopener">${escapeHtml(a.title || href || 'Listen')}</a>`;
    const el = `<media-embed${rawAttrs}${href && !a.href ? ` href="${escapeHtml(href)}"` : ''}>${fallback}</media-embed>`;
    // Markdown wraps a lone inline tag in <p>; the embed is a block.
    return open && close ? el : `${open || ''}${el}${close || ''}`;
  });
}

export function createMarkdown({ contentDir = 'content', assetsDir = 'src/assets', siteHost = '' } = {}) {
  const sizeOf = createImageSizer({ contentDir, assetsDir });
  const md = new MarkdownIt({ html: true, linkify: true, typographer: true });

  // --- heading anchors ------------------------------------------------------
  md.core.ruler.push('heading_ids', (state) => {
    const used = (state.env.headingIds ??= new Map());
    state.tokens.forEach((tok, i) => {
      if (tok.type !== 'heading_open' || tok.attrGet('id')) return;
      const text = state.tokens[i + 1].children.filter((t) => t.type === 'text' || t.type === 'code_inline').map((t) => t.content).join('');
      const base = slugify(text) || 'section';
      const n = used.get(base) || 0;
      used.set(base, n + 1);
      tok.attrSet('id', n ? `${base}-${n + 1}` : base);
      if (tok.tag === 'h1') state.env.report?.('body has an `# h1`; the template already prints the title as the page h1, start at `##`', 'warn');
    });
  });

  // --- images ---------------------------------------------------------------
  const img = (tok, env) => {
    const src = tok.attrGet('src');
    if (isExternal(src)) env.report?.(`image ${src} is hot-linked from another site; copy it into content/media/`, 'warn');
    return imgTag({ src, alt: tok.content, size: sizeOf(src) });
  };
  md.renderer.rules.image = (tokens, idx, _o, env) => img(tokens[idx], env);

  // A paragraph holding only an image (optionally inside a link) -> <figure>.
  md.core.ruler.push('figures', (state) => {
    const t = state.tokens;
    for (let i = 0; i + 2 < t.length; i++) {
      if (t[i].type !== 'paragraph_open' || t[i + 1].type !== 'inline') continue;
      const kids = t[i + 1].children.filter((c) => !(c.type === 'text' && c.content.trim() === ''));
      const linked = kids.length === 3 && kids[0].type === 'link_open' && kids[2].type === 'link_close';
      const image = linked ? kids[1] : kids.length === 1 ? kids[0] : null;
      if (!image || image.type !== 'image') continue;
      const caption = image.attrGet('title');
      let inner = img(image, state.env);
      if (linked) inner = `${md.renderer.renderInline([kids[0]], md.options, state.env)}${inner}</a>`;
      const fig = new state.Token('html_block', '', 0);
      fig.content =
        `<figure class="figure">${inner}` +
        (caption ? `<figcaption>${md.renderInline(caption, { ...state.env, headingIds: new Map() })}</figcaption>` : '') +
        '</figure>\n';
      t.splice(i, 3, fig);
    }
  });

  // --- tables ---------------------------------------------------------------
  md.core.ruler.push('table_labels', (state) => {
    let n = (state.env.tableCount ??= 0);
    state.tokens.forEach((tok, i) => {
      if (tok.type !== 'table_open') return;
      const heads = [];
      for (let j = i + 1; state.tokens[j].type !== 'thead_close'; j++) {
        if (state.tokens[j].type === 'inline') heads.push(state.tokens[j].children.filter((c) => c.type === 'text' || c.type === 'code_inline').map((c) => c.content).join('').trim());
      }
      n += 1;
      tok.meta = { label: `Table ${n}${heads.filter(Boolean).length ? `: ${heads.filter(Boolean).join(', ')}` : ''}` };
    });
    state.env.tableCount = n;
  });
  md.renderer.rules.table_open = (tokens, idx) =>
    `<div class="table-wrap" role="region" tabindex="0" aria-label="${escapeHtml(tokens[idx].meta?.label || 'Table')}">\n<table>\n`;
  md.renderer.rules.table_close = () => '</table>\n</div>\n';

  // --- external links -------------------------------------------------------
  const linkOpen = md.renderer.rules.link_open || ((tokens, idx, o, _e, self) => self.renderToken(tokens, idx, o));
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = tokens[idx].attrGet('href') || '';
    if (isExternal(href) && !(siteHost && new URL(href, 'https://x').host === siteHost)) tokens[idx].attrSet('rel', 'noopener');
    return linkOpen(tokens, idx, options, env, self);
  };

  // render(markdown, report?) -> html.  report(message, 'warn'|'error')
  return {
    sizeOf,
    render(src, report = () => {}) {
      const html = md.render(src, { report });
      return injectEmbedFallbacks(html, (m) => report(m, 'error'));
    },
    renderInline: (src) => md.renderInline(src, {}),
  };
}
