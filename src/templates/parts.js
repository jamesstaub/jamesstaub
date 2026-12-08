// Pieces shared by more than one page type: index lists, schedules, figures.

import { html, raw, attr } from './html.js';
import { formatDate, pad2, badges } from './format.js';
import { isExternal } from '../../lib/paths.js';
import { imgTag } from '../../lib/markdown.js';

export const rel = (href) => (isExternal(href) ? attr('rel', 'noopener') : '');

// <img> with intrinsic size read from the file at build time.
export const image = (ctx, { src, alt }, { lazy = true } = {}) => raw(imgTag({ src, alt, size: ctx.sizeOf(src), lazy }));

// header.article__head, used by articles and (without the dl) by index pages.
export function head({ kicker, title, deck, meta = [], entry }) {
  const marks = entry ? badges(entry).filter(Boolean) : [];
  return html`<header class="article__head">
${kicker || marks.length ? html`<p class="kicker">${kicker}${marks}</p>\n` : ''}<h1 class="article__title">${title}</h1>
${deck ? html`<p class="article__deck">${deck}</p>\n` : ''}${meta.length
    ? html`<dl class="article__meta">
${meta.map(([term, value]) => html`<div><dt>${term}</dt><dd>${value}</dd></div>\n`)}</dl>\n`
    : ''}</header>`;
}

// ol.index. `start` continues the numbering across sections on one page.
export function indexList(entries, start = 1, { covers = null } = {}) {
  return html`<ol class="index"${attr('start', start > 1 ? start : null)}>
${entries.map(
  (e, i) => html`<li class="index__item"><a class="index__link" href="${e.url}">${covers && e.hero ? html`<span class="index__cover">${image(covers, { src: e.hero.src, alt: '' })}</span> ` : ''}<span class="index__num">${pad2(start + i)}</span> <span class="index__title">${e.title}</span> ${e.year ? html`<span class="index__year">${e.year}</span> ` : ''}<span class="index__summary">${e.description}</span>${badges(e)}</a></li>\n`,
)}</ol>`;
}

export function section({ id, title, body }) {
  return html`<section class="section" id="${id}" aria-labelledby="${id}-title">
<h2 class="section__title" id="${id}-title">${title}</h2>
${body}
</section>`;
}

// time.schedule__date. With `date_display` the date is only approximate: print
// that text, and give `datetime` only the precision it states (a year, a
// year-month) or leave the attribute off when it states neither.
function when(e) {
  if (e.dateDisplay) {
    const known = /^\d{4}$/.test(e.dateDisplay.trim()) ? e.dateDisplay.trim() : null;
    return known
      ? html`<time class="schedule__date" datetime="${known}">${e.dateDisplay}</time>`
      : html`<span class="schedule__date">${e.dateDisplay}</span>`;
  }
  const iso = e.time ? `${e.date}T${e.time.padStart(5, '0')}` : e.date;
  return html`<time class="schedule__date" datetime="${iso}">${formatDate(e.date)}${e.time ? html` <span class="schedule__time">${e.time}</span>` : ''}</time>`;
}

// ol.schedule. `notes` are the rendered Markdown bodies, keyed by slug.
export function schedule(entries, notes = {}) {
  return html`<ol class="schedule">
${entries.map((e) => {
  const link = e.links[0];
  const title = link ? html`<a href="${link.href}"${rel(link.href)}>${e.title}</a>` : e.title;
  return html`<li class="schedule__item">${when(e)} <span class="schedule__title">${title}${e.draft ? badges({ draft: true }) : ''}</span>${e.venue ? html` <span class="schedule__venue">${e.venue}</span>` : ''}${e.city ? html` <span class="schedule__city">${e.city}</span>` : ''}${e.with ? html` <span class="schedule__with">${/^with\b/i.test(e.with) ? '' : 'with '}${e.with}</span>` : ''} <span class="schedule__summary">${e.description}</span>${notes[e.slug] ? html`\n<div class="schedule__note prose">${raw(notes[e.slug])}</div>` : ''}</li>\n`;
})}</ol>`;
}

// Splits live entries around the build date. Upcoming soonest first, past newest first.
export function splitLive(live, today) {
  const upcoming = live.filter((e) => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const past = live.filter((e) => e.date < today).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}
