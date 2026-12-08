// Internal link and image checking. Works on rendered HTML (so raw HTML in
// Markdown is covered too) plus the URLs that come straight from frontmatter.

import { existsSync, statSync } from 'node:fs';
import { isExternal } from './paths.js';
import { localFile } from './markdown.js';

// Every href/src/poster value in a chunk of HTML.
export function extractUrls(html) {
  const out = [];
  for (const tag of html.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const m of tag[0].matchAll(/\s(href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
      out.push({ attr: m[1].toLowerCase(), url: (m[2] ?? m[3]).replace(/&amp;/g, '&') });
    }
  }
  return out;
}

// What exists on the finished site: page routes, generated files, and the
// media/asset files that get copied across.
export function createSiteMap({ routes, draftRoutes = [], files = [], contentDir, assetsDir }) {
  const routeSet = new Set(routes);
  const draftSet = new Set(draftRoutes);
  const fileSet = new Set(files);
  const isFile = (p) => {
    try {
      return statSync(p).isFile();
    } catch {
      return false;
    }
  };
  return {
    // -> null when fine, otherwise a sentence saying what is wrong.
    check(url, from = '/') {
      if (!url || url.startsWith('#') || isExternal(url) || /^[a-z][a-z0-9+.-]*:/i.test(url)) return null;
      let path;
      try {
        path = decodeURIComponent(new URL(url, `https://x${from}`).pathname);
      } catch {
        return `"${url}" is not a valid URL`;
      }
      if (routeSet.has(path) || fileSet.has(path)) return null;
      if (draftSet.has(path) || draftSet.has(`${path}/`)) return `"${url}" points at a draft page, which is not published`;
      if (routeSet.has(`${path}/`)) return `"${url}" should end with a slash ("${path}/")`;
      const file = localFile(path, { contentDir, assetsDir });
      if (file) {
        if (isFile(file)) return null;
        return `"${url}" does not exist (looked for ${file})`;
      }
      const hint = url.startsWith('/') ? '' : ` (resolved to ${path}; use a root-relative path like /media/...)`;
      return `"${url}" does not resolve to any page or file${hint}`;
    },
    hasAsset: (path) => existsSync(localFile(path, { contentDir, assetsDir }) || ''),
  };
}
