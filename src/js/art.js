// Ornament layer. Fills the empty, aria-hidden decoration slots with generated
// graphic notation, seeded from the page slug so every page has its own stable
// drawing. Purely decorative: the page is complete without this file.
//
//   div.ornament[data-ornament="masthead|rule|colophon"]
//   div.score[data-score]            (home page; has a reading line)
//
// Slot sizes are reserved in styles/art.css, so nothing here moves layout.

import { compose } from './art/compose.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const slug = document.body.dataset.slug || location.pathname;
const slots = [...document.querySelectorAll('.ornament[data-ornament], .score[data-score]')];
const readers = new Map();

function draw(slot, index, redraw) {
  const w = slot.clientWidth;
  const h = slot.clientHeight;
  if (!w || !h || slot._w === w) return;
  slot._w = w;
  const kind = slot.dataset.ornament || 'score';
  slot.innerHTML =
    `<svg class="art art--${kind}" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">` +
    compose(kind, w, h, `${slug}/${kind}/${index}`) +
    (kind === 'score'
      ? `<g class="playhead"><path d="M0 0V${h}"/><path class="playhead__tip" d="M-4.5 0L4.5 0L0 7Z"/></g>`
      : '') +
    '</svg>';
  slot.dataset.art = redraw ? 'redrawn' : 'on';
  if (kind === 'score') readers.get(slot)?.refresh();
}

// The reading line on the home score. It follows the pointer across the
// drawing; with no pointer over it, it follows the page scroll instead. Marks
// it passes over are "sounded" (a class the stylesheet lets ring and decay).
function reader(slot) {
  let events = [];
  let head = null;
  let x = 0;
  let target = 0;
  let frame = 0;
  let live = false;
  let hovering = false;

  const step = () => {
    frame = 0;
    if (!head) return;
    x += (target - x) * 0.14;
    if (Math.abs(target - x) < 0.4) x = target;
    head.style.transform = `translateX(${x.toFixed(1)}px)`;
    for (const [ex, el] of events) el.classList.toggle('lit', Math.abs(ex - x) < 11);
    if (x !== target) frame = requestAnimationFrame(step);
  };
  const kick = () => {
    if (live && !frame && !still.matches) frame = requestAnimationFrame(step);
  };
  const onPointer = (e) => {
    if (e.pointerType === 'touch') return;
    const b = slot.getBoundingClientRect();
    hovering = e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    if (hovering) {
      target = e.clientX - b.left;
      kick();
    }
  };
  const onScroll = () => {
    if (hovering) return;
    const b = slot.getBoundingClientRect();
    const p = (innerHeight - b.top) / (innerHeight + b.height);
    target = Math.max(0, Math.min(1, p)) * b.width;
    kick();
  };

  return {
    refresh() {
      head = slot.querySelector('.playhead');
      events = [...slot.querySelectorAll('.ev')].map((el) => [+el.dataset.x, el]);
      onScroll();
      x = target;
      if (head) head.style.transform = `translateX(${x.toFixed(1)}px)`;
    },
    // listeners exist only while the score is on screen
    set(on) {
      if (on === live) return;
      live = on;
      const fn = on ? 'addEventListener' : 'removeEventListener';
      window[fn]('pointermove', onPointer, { passive: true });
      window[fn]('scroll', onScroll, { passive: true });
      if (on) onScroll();
      else if (frame) frame = cancelAnimationFrame(frame) || 0;
    },
  };
}

if (slots.length && 'IntersectionObserver' in window && 'ResizeObserver' in window) {
  const seen = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        // .is-visible gates the CSS animations, so nothing runs off-screen
        target.classList.toggle('is-visible', isIntersecting);
        if (isIntersecting) target.classList.add('is-inked');
        readers.get(target)?.set(isIntersecting);
      }
    },
    { rootMargin: '-8% 0px' }
  );

  let pending = 0;
  const resized = new ResizeObserver(() => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => slots.forEach((slot, i) => draw(slot, i, true)));
  });

  slots.forEach((slot, i) => {
    if (slot.hasAttribute('data-score')) readers.set(slot, reader(slot));
    draw(slot, i, false);
    seen.observe(slot);
    resized.observe(slot);
  });
}
