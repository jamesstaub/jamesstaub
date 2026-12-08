// Frontmatter and site.yml checks. Pure: takes raw entries, returns problems.
// Every problem is { file, message } so the build can say where to look.

export class ContentError extends Error {
  constructor(problems, warnings = []) {
    super(
      `${problems.length} content problem${problems.length === 1 ? '' : 's'}:\n` +
        problems.map((p) => `  ${p.file}: ${p.message}`).join('\n'),
    );
    this.name = 'ContentError';
    this.problems = problems;
    this.warnings = warnings;
  }
}

export const DESCRIPTION_MAX = 160;
export const STATUSES = ['live', 'wip', 'archive'];
export const CATEGORIES = ['album', 'remix', 'experiment'];
export const SCHEMAS = ['CreativeWork', 'SoftwareApplication', 'MusicAlbum', 'MusicRecording'];
// Routes the build itself owns; a page or redirect may not claim them.
export const RESERVED_SLUGS = ['media', 'assets', 'components', 'projects'];

const COMMON = ['title', 'description', 'kicker', 'year', 'date', 'status', 'featured', 'draft', 'tags', 'links', 'hero', 'scripts'];
export const ALLOWED_KEYS = {
  pages: COMMON,
  work: [...COMMON, 'schema'],
  music: [...COMMON, 'schema', 'category'],
  live: [...COMMON, 'venue', 'city', 'with', 'time', 'date_display'],
};
export const SITE_KEYS = ['title', 'tagline', 'description', 'url', 'language', 'author', 'location', 'nav', 'social', 'contact', 'colophon', 'redirects'];

const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isDate = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

function checkLinkList(v, name, add) {
  if (!Array.isArray(v)) return add(`\`${name}\` must be a list of { label, href }`);
  v.forEach((l, i) => {
    if (!isObj(l) || !isStr(l.label) || !isStr(l.href)) add(`\`${name}[${i}]\` needs a label and an href`);
  });
}

function checkEntry(entry, { components }, add, warn) {
  const { collection, slug, data: d } = entry;

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    add(`file name "${slug}.md" becomes the URL; use lowercase letters, digits and hyphens only`);
  }
  if (collection === 'pages' && RESERVED_SLUGS.includes(slug)) add(`"${slug}" is a reserved route`);

  const allowed = ALLOWED_KEYS[collection];
  for (const key of Object.keys(d)) {
    if (!allowed.includes(key)) {
      const elsewhere = Object.entries(ALLOWED_KEYS).filter(([, keys]) => keys.includes(key)).map(([c]) => c);
      add(
        `unknown frontmatter key \`${key}\`` +
          (elsewhere.length ? ` (only valid in ${elsewhere.join(', ')})` : ` (allowed: ${allowed.join(', ')})`),
      );
    }
  }

  if (!isStr(d.title)) add('missing `title`');
  if (!isStr(d.description)) add('missing `description`');
  else if ([...d.description.trim()].length > DESCRIPTION_MAX) {
    warn(`\`description\` is ${[...d.description.trim()].length} characters; keep it to ${DESCRIPTION_MAX} or fewer`);
  }

  if (d.kicker != null && !isStr(d.kicker)) add('`kicker` must be a string');
  if (d.year != null && !isStr(d.year) && typeof d.year !== 'number') add('`year` must be a string or number');
  if (d.date != null && !isDate(d.date)) add(`\`date\` must be an ISO date like 2018-01-01 (got ${JSON.stringify(d.date)})`);
  if (d.status != null && !STATUSES.includes(d.status)) add(`\`status\` must be one of ${STATUSES.join(' | ')} (got ${JSON.stringify(d.status)})`);
  if (d.featured != null && typeof d.featured !== 'number') add('`featured` must be a number (the spotlight order)');
  if (d.draft != null && typeof d.draft !== 'boolean') add('`draft` must be true or false');
  if (d.tags != null && !(Array.isArray(d.tags) && d.tags.every((t) => isStr(t) || typeof t === 'number'))) add('`tags` must be a list of strings');
  if (d.links != null) checkLinkList(d.links, 'links', add);
  if (d.hero != null) {
    if (!isObj(d.hero) || !isStr(d.hero.src)) add('`hero` needs a `src`');
    else {
      if (!isStr(d.hero.alt)) add('`hero.alt` is required (describe the image)');
      const extra = Object.keys(d.hero).filter((k) => !['src', 'alt', 'caption'].includes(k));
      if (extra.length) add(`unknown \`hero\` key${extra.length > 1 ? 's' : ''}: ${extra.join(', ')}`);
    }
  }
  if (d.scripts != null) {
    if (!(Array.isArray(d.scripts) && d.scripts.every(isStr))) add('`scripts` must be a list of component names');
    else if (components) {
      for (const name of d.scripts) {
        if (!components.includes(name)) add(`\`scripts\` names "${name}" but src/js/components/${name}.js does not exist`);
      }
    }
  }
  if (d.schema != null && !SCHEMAS.includes(d.schema)) add(`\`schema\` must be one of ${SCHEMAS.join(' | ')}`);

  if (collection === 'music') {
    if (d.category == null) add(`missing \`category\` (${CATEGORIES.join(' | ')})`);
    else if (!CATEGORIES.includes(d.category)) add(`\`category\` must be one of ${CATEGORIES.join(' | ')} (got ${JSON.stringify(d.category)})`);
  }
  if (collection === 'live') {
    if (d.date == null) add('missing `date` (live entries are sorted into upcoming and past by it)');
    for (const k of ['venue', 'city', 'with', 'date_display']) if (d[k] != null && typeof d[k] !== 'string') add(`\`${k}\` must be a string`);
    if (d.time != null && !/^\d{1,2}:\d{2}$/.test(String(d.time))) add('`time` must be a quoted 24-hour time like "20:00"');
  }
}

function checkSite(site, file, add, warn) {
  if (!isObj(site)) return add('must be a YAML mapping');
  if (!isStr(site.title)) add('missing `title`');
  if (!isStr(site.description)) add('missing `description`');
  else if ([...site.description.trim()].length > DESCRIPTION_MAX) warn(`\`description\` is over ${DESCRIPTION_MAX} characters`);
  if (site.url != null && !/^https?:\/\/[^/]+/.test(String(site.url))) add('`url` must be an absolute http(s) URL');
  for (const key of ['nav', 'social']) if (site[key] != null) checkLinkList(site[key], key, add);
  if (site.contact != null) {
    const c = site.contact;
    if (!isObj(c)) add('`contact` must be a mapping: { label, href }');
    else if (isStr(c.label) !== isStr(c.href)) add('`contact` needs both a label and an href (or leave both empty)');
  }
  if (site.redirects != null) {
    if (!isObj(site.redirects)) add('`redirects` must be a mapping of old path to new path');
    else {
      for (const [from, to] of Object.entries(site.redirects)) {
        if (!/^\/[^?#]*$/.test(from) || !isStr(to)) add(`redirect ${JSON.stringify(from)} must map a root-relative path to a path or URL`);
      }
    }
  }
  for (const key of Object.keys(site)) {
    if (!SITE_KEYS.includes(key)) warn(`unknown key \`${key}\` is ignored (known: ${SITE_KEYS.join(', ')})`);
  }
}

// -> { errors, warnings }. Without `drafts`, problems in draft entries are
// demoted to warnings: an unfinished draft must not block a production build.
export function validate({ site, siteFile = 'content/site.yml', entries }, { drafts = false, components = null } = {}) {
  const errors = [];
  const warnings = [];

  checkSite(site, siteFile, (message) => errors.push({ file: siteFile, message }), (message) => warnings.push({ file: siteFile, message }));

  const seen = new Map();
  for (const entry of entries) {
    const skipped = entry.data?.draft === true && !drafts;
    const warn = (message) => warnings.push({ file: entry.file, message: skipped ? `(draft) ${message}` : message });
    const add = skipped ? warn : (message) => errors.push({ file: entry.file, message });
    checkEntry(entry, { components }, add, warn);

    // Slugs are compared case-insensitively: Euclip.md and euclip.md collide
    // on the deployed (case-preserving) host even if the local disk allows both.
    const key = `${entry.collection}/${entry.slug.toLowerCase()}`;
    if (seen.has(key)) add(`duplicate slug "${entry.slug}" (also ${seen.get(key)})`);
    else seen.set(key, entry.file);
  }

  if (!entries.some((e) => e.collection === 'pages' && e.slug === 'home')) {
    errors.push({ file: siteFile.replace(/site\.yml$/, 'pages/home.md'), message: 'missing (the home page intro lives here)' });
  }
  return { errors, warnings };
}
