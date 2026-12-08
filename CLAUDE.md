# jamesstaub.com

Portfolio for James Staub: composer/cellist, creative technologist / audio developer /
instrument builder. Three audiences read it: people booking or programming music, people
interested in the instruments and software, and hiring managers at music-technology
software companies. Deployed to GitHub Pages at https://jamesstaub.com (CNAME).

## Architecture

Static site. Markdown in `content/` is baked into plain HTML in `dist/` by `node build.js`
(Node 22, see `.nvmrc`; ESM; no framework). GitHub Actions runs the build and deploys
`dist/`. The browser gets hand-written CSS and vanilla JS custom elements — no React, no
CSS framework, no client-side router. Every page must be fully readable with JS disabled.

```
content/            editorial agent
  site.yml            site title, nav, socials, contact
  pages/*.md          home.md, about.md, 404.md
  work/*.md           technology projects
  music/*.md          releases
  live/*.md           performances (one file per event)
  media/<collection>/<slug>/*   images, served at /media/<collection>/<slug>/*
src/
  templates/          infrastructure agent   (template-literal functions -> HTML)
  js/site.js          infrastructure agent   (entry: functional custom elements)
  js/components/      infrastructure agent
  js/art.js           design agent           (entry: ornament + animation layer)
  js/art/             design agent
  styles/main.css     design agent           (entry; @imports the rest of styles/)
  assets/             design agent           (fonts, textures, favicon, og image)
build.js, lib/, scripts/, package.json, .github/   infrastructure agent
```

Each agent edits only its own paths. If you need a change in someone else's area, say so
in your final report instead of making it.

`content/site.yml` keys: `title`, `tagline`, `description` (both required with `title`),
`url`, `language`, `author`, `location`, `nav[]` and `social[]` (lists of `{ label, href }`),
`contact { label, href }` (prints nothing while either is empty), `colophon`, and optional
`redirects` (`{ "/old/": "/new/" }`). The masthead dateline is `tagline · location`. A nav
item pointing at a draft page is dropped until the page is published. Unknown keys warn.

Files whose names start with `_` (`content/live/_template.md`) are ignored entirely.
Optional `content/pages/work.md`, `music.md` and `live.md` supply the title, description,
kicker and intro prose of those index pages; they do not get routes of their own. Any other
`content/pages/<slug>.md` becomes `/<slug>/`. Live entries have no pages of their own; their
body prints as a note under the entry on `/live/`.

Routes: `/`, `/work/`, `/work/<slug>/`, `/music/`, `/music/<slug>/`, `/live/`, `/about/`,
`/404.html`. Old SPA routes `/projects` and
`/music` should keep working (`/projects/` redirects to `/work/`). Also emitted: `feed.xml`
(RSS of work + music), `sitemap.xml`, `robots.txt`, `.nojekyll`, `CNAME`.

## Content contract (frontmatter)

```yaml
title: Euclip                     # required
description: One sentence, <=160 chars, used for <meta description> and index summaries
kicker: Web instrument            # short category label printed above the title
year: "2018–present"              # display string
date: 2018-01-01                  # ISO, for sorting (newest first)
status: live | wip | archive
featured: 1                       # spotlight order on the home page; omit if not featured
draft: true                       # not built, not linked, not in sitemap
tags: [web audio, live coding]
links:                            # printed as the article's reference list
  - { label: euclip.app, href: "https://euclip.app" }
hero: { src: /media/work/euclip/console.png, alt: "...", caption: "..." }
scripts: [lattice-demo]           # extra per-page modules: src/js/components/<name>.js
# work and music only
schema: SoftwareApplication       # JSON-LD type override: CreativeWork | SoftwareApplication |
                                  # MusicAlbum | MusicRecording. Default: CreativeWork for work,
                                  # MusicAlbum for category album, MusicRecording otherwise
# music only
category: album | remix | experiment
# live only
venue: "..."   city: "..."   with: "..."   time: "20:00"
date_display: "2025"              # approximate date: printed instead of `date`, which then
                                  # only sorts; no Event startDate is published
```

`title` and `description` are required everywhere; `category` is required for music and
`date` for live; `hero` needs `alt`. `featured` works on work and music entries. The build
fails, naming the file, on a missing required key, an unknown key, a wrong type, a
duplicate slug, a `scripts:` name with no component file, or an internal link or image
path that resolves to nothing (links to pages must end in `/`; links to a `draft` page are
errors). A description over 160 characters warns. Problems in a `draft: true` file only
warn until it is built (`--drafts`, or once published). File names are the slugs:
lowercase letters, digits, hyphens.

Body is Markdown (markdown-it, raw HTML allowed) so long posts can carry tables, figures,
iframes and custom elements. An image alone in a paragraph, `![alt](src "caption")`,
renders as `<figure class="figure">` with `<figcaption>` (the caption takes inline
Markdown); every local image gets `width`/`height` from the file, `loading="lazy"` and
`decoding="async"`. Image and link paths are root-relative (`/media/...`, `/work/euclip/`).
`##`..`######` headings get an `id` slugified from their text (`## Programme note` ->
`#programme-note`; a repeat gets `-2`), so content can deep-link; start at `##`, the
template prints the `h1`. Markdown tables are wrapped in `<div class="table-wrap"
role="region" tabindex="0" aria-label="Table 1: <column heads>">` (raw HTML tables are not).
External links get `rel="noopener"`. Third-party players never load eagerly; use the facade element, which
shows a plain link until activated:

```html
<media-embed provider="bandcamp" id="2787704011" title="ARC! by James Staub"
  href="https://muddywires.bandcamp.com/album/arc"></media-embed>
```
`provider` is `bandcamp` (album id), `youtube` (video id) or `soundcloud` (`id` plus
`kind="tracks|playlists"`); bandcamp also takes `kind="track"` and both audio players an
optional `height`. `href` is the no-JS link: required for bandcamp and soundcloud, derived
from the id for youtube. The build writes the fallback inside the element,
`<a class="media-embed__link" href rel="noopener">title</a>`, and fails on a missing
`id`, `title` or `href`. In the browser `site.js` prepends
`button.media-embed__button` (`span.media-embed__verb` "Play" + `span.media-embed__title`)
and sets `data-provider` and `data-state="idle"`; pressing it replaces the button with
`iframe.media-embed__frame` (titled, `width="100%"`, `height` attribute for audio,
inline `aspect-ratio: 16/9` for video) and sets `data-state="active"`. The link stays.

## Markup contract (templates emit, CSS styles)

Semantic HTML first; classes are BEM-ish and stable:

- `body.page.page--<collection>` with `data-slug` and `data-kind`; first child `a.skip-link`. Collection is `home | work | music | live | pages`; slug is the entry slug, `index` on the three index pages, `home`, `404`; kind is `home | index | article | page | error`
- `header.masthead` > `a.masthead__title`, `p.masthead__dateline`, `nav.masthead__nav` (`ul > li > a[aria-current]`)
- `main#main`
- badges: `span.badge.badge--wip` ("In progress") and, in `--drafts` builds only, `span.badge.badge--draft`. On index items the badge is the last child of `a.index__link`; on articles and cards it sits inside `p.kicker`
- article pages: `article.article` > `header.article__head` (`p.kicker`, `h1.article__title`, `p.article__deck`, `dl.article__meta`), optional `figure.article__hero`, `div.article__body.prose`, `footer.article__foot` (`ul.article__links`, prev/next `nav.article__pager` > `a.article__pager-link.article__pager-link--prev|next[rel]` > `span.article__pager-label`, `span.article__pager-title`). Each `dl.article__meta` pair is wrapped in a `div`. `figure.article__hero`, `p.kicker`, the `dl` and the footer are omitted when they would be empty. `/about/` and other pages use the same article structure, as does `/404.html`
- index pages: `section.section` > `h2.section__title`, then `ol.index` > `li.index__item` > `a.index__link` containing `span.index__num`, `span.index__title`, `span.index__year`, `span.index__summary`; optional `span.badge` for `wip`. Index pages (`/work/`, `/music/`, `/live/`) open with a bare `header.article__head` (kicker, `h1.article__title`, `p.article__deck`), optional intro `div.prose`. `/work/` has sections `#current` and `#archive` (by `status`); `/music/` has `#albums`, `#remixes`, `#experiments` (by `category`); numbering runs on across sections (`ol[start]`). On `/music/` an entry with a `hero` gets `span.index__cover > img` (cover art, empty alt) as the first child of the link. `span.index__year` is omitted when there is no year
- home: `div.score`, then `section.lede` (`h1.lede__title`, `div.lede__body.prose`), `section.spotlight` > `h2.section__title`, then `article.card` > `a.card__link` wrapping (`figure.card__figure`, `p.kicker`, `h3.card__title`, `p.card__summary`; figure and kicker omitted when empty), then an ornament `rule` and `section.bulletin` (`h2.section__title`, `ol.schedule` of up to five upcoming dates, `p.bulletin__more`). Spotlight and bulletin are omitted when they have nothing to show
- live: `ol.schedule` > `li.schedule__item` > `time.schedule__date`, `span.schedule__venue`, `span.schedule__city`, `span.schedule__with`. In full: `time.schedule__date[datetime]` (containing `span.schedule__time` when a time is set; a plain `span.schedule__date` when `date_display` is not a bare year), `span.schedule__title` (linked to the entry's first link if it has one), venue, city, with (each omitted when empty), `span.schedule__summary`, and on `/live/` an optional `div.schedule__note.prose`. `/live/` has sections `#upcoming` (a `p.section__empty` when there are none) and `#past`, split on the build date; CI rebuilds daily
- `footer.colophon` > ornament `colophon`, `ul.colophon__links` (social, contact, RSS), `p.colophon__note`
- decoration slots, always `aria-hidden="true"` and empty in the HTML: `div.ornament[data-ornament="masthead|rule|colophon"]`, and on the home page `div.score[data-score]`. `art.js` draws into them; the page must look finished when they stay empty.

## Standards

Lighthouse 100 across the board is the target: valid HTML, one `h1`, landmark regions,
visible focus, WCAG AA contrast, `prefers-reduced-motion` and `prefers-color-scheme`
respected, self-hosted fonts with `font-display: swap`, images with width/height and lazy
loading, canonical + Open Graph + JSON-LD (`Person`, `CreativeWork`/`MusicAlbum`/`Event`),
`sitemap.xml`, `robots.txt`, RSS. No third-party requests on page load.

## Design direction

Mid-century print, not a web template. Kit of parts: hand-drawn lines and curves on
textured graph paper / manuscript paper, in the manner of 1950s–60s graphic scores; and
the publication design of a mid-century science journal — Futura-like geometric sans for
heads, newsprint serif for copy, columns, rules, datelines, numbered items. No rounded
buttons, cards with shadows, gradients-as-decoration, hero carousels, or Material/Bootstrap
idioms. Animation is subtle and optional.

## Commands

Node 22 (`nvm use`). `npm run build` bakes `dist/`; `npm run dev` builds with drafts
(badged, every page `noindex`), watches `content/`, `src/` and `lib/`, and serves
http://localhost:4400 (`PORT` to change; `.claude/launch.json` has it as `site`).
`npm test` runs `lib/*.test.js` against `lib/fixtures/content/`.
`node build.js --content <dir> --out <dir>` builds another content directory;
`BASE_PATH=/repo` prefixes every root-relative URL; `BUILD_DATE=YYYY-MM-DD` pins "today".

Build notes for the other agents: `src/styles/main.css` and `src/js/art.js` are bundled and
minified with esbuild to `/styles.css` and `/art.js` (a missing entry warns and is skipped;
an entry that exists but does not compile fails the build). CSS `url()`s are not inlined:
write `/assets/...` or a relative path into `src/assets/`. Templates link
`/assets/favicon.svg` and use `/assets/og.png` as the default social image when it exists.
`theme-color` values live in `src/templates/layout.js`. All scripts are `type="module"`.
Content loading sits behind `lib/content.js` (`loadLocal` -> `prepare`); a Sheets loader
only has to return the same raw `{ site, entries }` shape.
