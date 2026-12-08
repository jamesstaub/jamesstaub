// Small display helpers shared by the templates.

import { html } from './html.js';

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// "2026-12-12" -> "12 Dec 2026"
export const formatDate = (iso) => (iso ? DATE.format(new Date(`${iso}T00:00:00Z`)) : '');

export const pad2 = (n) => String(n).padStart(2, '0');

export const STATUS_LABEL = { live: 'Live', wip: 'In progress', archive: 'Archive' };
export const CATEGORY_LABEL = { album: 'Albums', remix: 'Remixes', experiment: 'Experiments' };
export const CATEGORY_SINGULAR = { album: 'Album', remix: 'Remix', experiment: 'Experiment' };

// The one place badge markup is written. `span.badge.badge--wip|draft`.
export const badges = (entry) => [
  entry.status === 'wip' && html` <span class="badge badge--wip">In progress</span>`,
  entry.draft && html` <span class="badge badge--draft">Draft</span>`,
];
