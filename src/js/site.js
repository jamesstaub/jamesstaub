// Entry for the site's functional JavaScript, loaded on every page as a
// deferred module. Each import defines one custom element that enhances
// markup the build already wrote; nothing here is needed to read the page.
// Page-specific components are not imported here: a page names them in its
// `scripts:` frontmatter and the build loads src/js/components/<name>.js there.
import './components/media-embed.js';
