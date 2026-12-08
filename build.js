// Bakes content/ into static HTML in dist/.
//   node build.js                    production build (drafts left out)
//   node build.js --drafts           include `draft: true` pages, badged and noindex
//   node build.js --content <dir>    read content from another directory (CONTENT_DIR)
//   node build.js --out <dir>        write somewhere other than dist/ (OUT_DIR)
//   BASE_PATH=/repo node build.js    site served under /repo/ (GitHub Pages project site)
//   BUILD_DATE=2026-01-31            "today" for the upcoming/past split on /live/

import { parseArgs } from 'node:util';
import { build, ContentError } from './lib/build.js';
import { BASE_PATH } from './lib/paths.js';

const { values: args } = parseArgs({
  options: { drafts: { type: 'boolean', default: false }, content: { type: 'string' }, out: { type: 'string' } },
});

const ci = !!process.env.GITHUB_ACTIONS;
// In GitHub Actions, print problems as annotations so they show on the run
// summary page and against the file in a pull request.
const annotate = (level, { file, message }) =>
  ci
    ? console.log(`::${level} ${file ? `file=${file},` : ''}title=${level === 'error' ? 'Build failed' : 'Build warning'}::${message.replace(/\n/g, '%0A')}`)
    : console[level === 'error' ? 'error' : 'warn'](`${level === 'error' ? 'error' : 'warn'}  ${file ? `${file}: ` : ''}${message}`);

if (BASE_PATH) console.log(`base path: ${BASE_PATH}`);
try {
  const { warnings } = await build({
    contentDir: args.content || process.env.CONTENT_DIR || 'content',
    outDir: args.out || process.env.OUT_DIR || 'dist',
    drafts: args.drafts,
    today: process.env.BUILD_DATE || undefined,
  });
  warnings.forEach((w) => annotate('warning', w));
} catch (err) {
  if (err instanceof ContentError) {
    err.warnings.forEach((w) => annotate('warning', w));
    err.problems.forEach((p) => annotate('error', p));
    console.error(`\nBuild failed: ${err.problems.length} content problem${err.problems.length === 1 ? '' : 's'}. Nothing was written.`);
  } else {
    annotate('error', { message: err.message });
    if (!ci && process.env.DEBUG) console.error(err);
  }
  process.exit(1);
}
