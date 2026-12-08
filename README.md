Software developer specializing in music technology and web application development.

[jamesstaub.com](https://jamesstaub.com)

---

## About this repository

Portfolio of James Staub. A static site: Markdown in `content/` is baked into plain HTML
in `dist/` by `node build.js` and deployed to GitHub Pages by `.github/workflows/main.yml`.
No framework; the browser gets one stylesheet and a few small ES modules.

```sh
nvm use            # Node 22
npm install
npm run dev        # build with drafts, watch content/ and src/, serve http://localhost:4400
npm run build      # production build into dist/ (drafts left out)
npm run serve      # serve an existing dist/
npm test           # loader, validator and Markdown tests
```

## Layout

```
content/            words and media (Markdown + YAML frontmatter, site.yml)
src/templates/      template-literal functions that emit the HTML
src/js/             site.js + components/ (custom elements), art.js + art/ (ornament)
src/styles/         main.css and its imports
src/assets/         fonts, favicon, og image -> /assets/
lib/                content loading, validation, Markdown, link checks, bundling
build.js            the build command
scripts/            dev server
```

`CLAUDE.md` is the full reference: the frontmatter schema, the routes, and the markup
contract between templates and stylesheet.

## Writing

Add a Markdown file to `content/work/`, `content/music/` or `content/live/`; the file name
is the URL. `draft: true` keeps a page out of the production build (it still shows, badged,
under `npm run dev`). Files whose names start with `_` are ignored.

The build stops, naming the file, on a missing `title` or `description`, an unknown
frontmatter key, a link or image that points at nothing, or a `scripts:` entry with no
matching `src/js/components/<name>.js`.

`node build.js --content <dir> --out <dir>` builds another content directory, and
`BASE_PATH=/repo` builds for hosting under a sub-path.
