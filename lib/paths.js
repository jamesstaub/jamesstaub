// URL helpers shared by the build and the templates.

// Path prefix for hosting under a subdirectory, e.g. "/jamesstaub" on a GitHub
// Pages project site. "" (the default, and what the CNAME deploy uses) means
// the site is at the root.
export const BASE_PATH = (process.env.BASE_PATH || '').trim().replace(/\/+$/, '');

// "/work/" -> "/jamesstaub/work/". Only root-relative paths change.
export const withBase = (path) =>
  typeof path === 'string' && path.startsWith('/') && !path.startsWith('//') ? BASE_PATH + path : path;

// site.url without a trailing slash, and without BASE_PATH if it was included,
// so that siteOrigin(site) + withBase(path) never doubles the prefix.
export function siteOrigin(site) {
  let url = String(site?.url || '').trim().replace(/\/+$/, '');
  if (BASE_PATH && url.endsWith(BASE_PATH)) url = url.slice(0, -BASE_PATH.length);
  return url;
}

export const isExternal = (href) => /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(href);

// Prefixes every root-relative URL attribute in a finished HTML document.
// Templates and Markdown always write "/work/..."; this is the one place the
// base path is applied, so content never has to know about it.
export function applyBase(html) {
  if (!BASE_PATH) return html;
  return html
    .replace(/(\s(?:href|src|poster|action)=)(["'])\/(?!\/)/g, `$1$2${BASE_PATH}/`)
    .replace(/(http-equiv="refresh" content="\d+;\s*url=)\/(?!\/)/g, `$1${BASE_PATH}/`);
}
