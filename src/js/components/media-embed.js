import BaseElement from './BaseElement.js';

/**
 * <media-embed provider="bandcamp|youtube|soundcloud" id="..." title="..." href="...">
 *   <a class="media-embed__link" href="...">title</a>      (written by the build)
 * </media-embed>
 *
 * A facade for third-party players. Nothing is requested from the provider
 * until the reader asks: the element adds a real <button>, and pressing it
 * (click, Enter or Space) swaps in the provider's iframe. Without this script
 * the reader still has the link.
 *
 * Optional attributes: kind (bandcamp: album|track, soundcloud: tracks|playlists),
 * height (px, for the audio players).
 *
 * State for CSS: [data-state="idle|active"], [data-provider] mirrors provider.
 */
const PROVIDERS = {
  bandcamp: {
    verb: 'Play',
    src: ({ id, kind = 'album' }) =>
      `https://bandcamp.com/EmbeddedPlayer/${kind === 'track' ? 'track' : 'album'}=${encodeURIComponent(id)}/size=large/bgcol=ffffff/linkcol=333333/tracklist=true/artwork=small/transparent=true/`,
    height: 472,
  },
  youtube: {
    verb: 'Play',
    src: ({ id }) => `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`,
    allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
    video: true,
  },
  soundcloud: {
    verb: 'Play',
    src: ({ id, kind = 'tracks' }) =>
      `https://w.soundcloud.com/player/?url=${encodeURIComponent(`https://api.soundcloud.com/${kind === 'playlists' ? 'playlists' : 'tracks'}/${id}`)}&auto_play=true&show_comments=false&visual=false`,
    allow: 'autoplay',
    height: ({ kind }) => (kind === 'playlists' ? 450 : 166),
  },
};

export default class MediaEmbed extends BaseElement {
  render() {
    const provider = PROVIDERS[this.getAttribute('provider')];
    if (!provider || !this.getAttribute('id') || this.dataset.state) return;
    this.provider = provider;
    this.dataset.provider = this.getAttribute('provider');
    this.dataset.state = 'idle';

    const title = this.getAttribute('title') || 'media';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'media-embed__button';
    button.innerHTML = '<span class="media-embed__verb"></span> <span class="media-embed__title"></span>';
    button.firstChild.textContent = provider.verb;
    button.lastChild.textContent = title;
    this.prepend(button);
    this.bindEvent(button, 'click', () => this.activate());
  }

  /** Replace the facade with the provider's player. */
  activate() {
    if (this.dataset.state !== 'idle') return;
    const { provider } = this;
    const opts = { id: this.getAttribute('id'), kind: this.getAttribute('kind') || undefined };

    const frame = document.createElement('iframe');
    frame.className = 'media-embed__frame';
    frame.title = this.getAttribute('title') || 'Embedded player';
    frame.src = provider.src(opts);
    frame.setAttribute('allow', provider.allow || '');
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.width = '100%';
    if (provider.video) {
      frame.allowFullscreen = true;
      frame.style.aspectRatio = '16 / 9';
      frame.style.height = 'auto';
    } else {
      const h = Number(this.getAttribute('height')) || (typeof provider.height === 'function' ? provider.height(opts) : provider.height);
      frame.height = String(h);
    }
    frame.style.border = '0';

    this.unbindAll();
    this.q('.media-embed__button')?.replaceWith(frame);
    this.dataset.state = 'active';
    frame.focus({ preventScroll: true });
  }

  teardown() {
    super.teardown();
    // Moved or removed while idle: drop the button so render() can start clean.
    if (this.dataset.state === 'idle') {
      this.q('.media-embed__button')?.remove();
      delete this.dataset.state;
    }
  }
}

MediaEmbed.define('media-embed');
