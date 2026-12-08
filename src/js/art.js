// Ornament layer. Fills the empty, aria-hidden decoration slots with generated
// graphic notation, seeded from the page slug so every page has its own stable
// drawing. Purely decorative: the page is complete without this file.
//
//   div.ornament[data-ornament="masthead|rule|colophon"]
//   div.score[data-score]            (home page; has a reading line, and
//                                     plays as sound once clicked)
//
// Slot sizes are reserved in styles/art.css, so nothing here moves layout.

import { compose } from './art/compose.js';
import { createSound } from './art/sound.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const coarse = matchMedia('(pointer: coarse)');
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
      ? `<g class="playhead"><path d="M0 0V${h}"/><path class="playhead__tip" d="M-4.5 0L4.5 0L0 7Z"/></g>` +
        (still.matches ? '' : `<text class="art__hint" x="${w - 10}" y="16" text-anchor="end">${coarse.matches ? 'Tap' : 'Click'} to play</text>`)
      : '') +
    '</svg>';
  slot.dataset.art = redraw ? 'redrawn' : 'on';
  if (kind === 'score') readers.get(slot)?.refresh();
}

// The reading line on the home score. It follows the pointer across the
// drawing; with no pointer over it, it follows the page scroll instead. Marks
// it passes over are "sounded": a class the stylesheet lets ring and decay,
// and, once the reader has clicked the score, actual sound (art/sound.js).
// A click also plays the score through from that point; moving the pointer
// takes over again and scrubs. Scrolling never makes sound.
const PLAY_SPEED = 95; // px per second when the score plays itself

// y on a cubic Bézier (x1 y1 c1x c1y c2x c2y x2 y2) at horizontal position x
function sweepY(p, x) {
  const bez = (a, b, c, d, t) => {
    const u = 1 - t;
    return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  };
  let lo = 0;
  let hi = 1;
  const rising = p[6] >= p[0];
  for (let i = 0; i < 14; i++) {
    const t = (lo + hi) / 2;
    if (bez(p[0], p[2], p[4], p[6], t) < x === rising) lo = t;
    else hi = t;
  }
  return bez(p[1], p[3], p[5], p[7], (lo + hi) / 2);
}

function reader(slot) {
  let events = [];
  let marks = [];
  let mods = [];
  let head = null;
  let hint = null;
  let x = 0;
  let target = 0;
  let frame = 0;
  let live = false;
  let hovering = false;
  let source = 'scroll'; // what is moving the line: scroll | pointer | auto
  let last = 0;
  let downAt = 0;
  let w = 1;
  let h = 1;
  const sound = still.matches ? null : createSound(slug);

  // Strike the marks the line crossed between `from` and `to`.
  const play = (from, to, dt) => {
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    const vel = source === 'auto' ? 0.55 : Math.max(0.2, Math.min(1, (hi - lo) / Math.max(dt, 1) / 1.6));
    const state = { sweeps: [], trems: [], bend: 0, swell: null, held: false };
    for (const m of mods) {
      if (to < m.x0 || to > m.x1) continue;
      const t = (to - m.x0) / Math.max(1, m.x1 - m.x0);
      if (m.kind === 'sweep') state.sweeps.push(1 - Math.max(0, Math.min(1, sweepY(m.p, to) / h)));
      else if (m.kind === 'trem') state.trems.push(1 - Math.max(0, Math.min(1, sweepY(m.p, to) / h)));
      else if (m.kind === 'glide') state.bend += ((m.p[1] - m.p[3]) / h) * t * 2;
      else if (m.kind === 'hair') state.swell = t;
      else if (m.kind === 'span') state.held = true;
    }
    state.bend = Math.max(-1, Math.min(1, state.bend));
    sound.modulate(state);
    for (const m of marks) {
      if (m.bar) {
        const inside = (v) => v >= m.x0 && v <= m.x1;
        if (!inside(from) && (inside(to) || (lo < m.x0 && hi > m.x1))) sound.bar(m, vel);
      } else if (m.at > lo && m.at <= hi) {
        sound.blip(m, vel);
      }
    }
  };

  const step = (now) => {
    frame = 0;
    if (!head) return;
    const dt = Math.min(64, now - (last || now));
    last = now;
    const from = x;
    if (source === 'auto') {
      x = target = Math.min(w, x + (PLAY_SPEED * dt) / 1000);
      if (x >= w) source = 'pointer';
    } else {
      x += (target - x) * 0.14;
      if (Math.abs(target - x) < 0.4) x = target;
    }
    head.style.transform = `translateX(${x.toFixed(1)}px)`;
    for (const [ex, el] of events) el.classList.toggle('lit', Math.abs(ex - x) < 11);
    if (sound?.on && source !== 'scroll' && x !== from) play(from, x, dt);
    if (x !== target || source === 'auto') frame = requestAnimationFrame(step);
    else last = 0;
  };
  const kick = () => {
    if (live && !frame && !still.matches) frame = requestAnimationFrame(step);
  };
  const within = (e) => {
    const b = slot.getBoundingClientRect();
    return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom
      ? e.clientX - b.left
      : null;
  };
  const onPointer = (e) => {
    if (e.pointerType === 'touch') return;
    const at = within(e);
    hovering = at !== null;
    if (!hovering) return;
    // a click's own jitter does not cancel the play-through it started
    if (source === 'auto' && Math.abs(at - downAt) < 8) return;
    source = 'pointer';
    target = at;
    kick();
  };
  const onDown = (e) => {
    const at = within(e);
    if (at === null || !sound || e.button > 0) return;
    sound.start();
    slot.classList.add('is-sounding');
    downAt = at;
    x = target = at;
    last = 0;
    source = 'auto';
    kick();
  };
  const onScroll = () => {
    if (hovering || source === 'auto') return;
    source = 'scroll';
    const b = slot.getBoundingClientRect();
    const p = (innerHeight - b.top) / (innerHeight + b.height);
    target = Math.max(0, Math.min(1, p)) * b.width;
    kick();
  };

  return {
    refresh() {
      w = slot.clientWidth || 1;
      h = slot.clientHeight || 1;
      head = slot.querySelector('.playhead');
      hint = slot.querySelector('.art__hint');
      if (hint && !sound) hint.remove();
      events = [...slot.querySelectorAll('.ev')].map((el) => [+el.dataset.x, el]);
      // what each mark means to the instrument
      marks = events.map(([ex, el]) => {
        const spot = el.classList.contains('spot');
        if (el.tagName === 'circle') {
          return {
            at: ex, x: ex / w, y: +el.getAttribute('cy') / h, r: +el.getAttribute('r'),
            ring: el.classList.contains('ring'), spot,
          };
        }
        const b = el.getBBox();
        const vertical = b.height > b.width;
        return {
          bar: true, x0: b.x, x1: b.x + b.width, x: ex / w, y: (b.y + b.height / 2) / h,
          len: vertical ? b.height : b.width, thick: vertical ? b.width : b.height, vertical, spot,
        };
      });
      mods = [...slot.querySelectorAll('[data-m]')].map((el) => {
        const p = el.dataset.p.split(' ').map(Number);
        const kind = el.dataset.m;
        const ends = kind === 'span' || kind === 'hair' ? [p[0], p[1]] : kind === 'glide' ? [p[0], p[2]] : [p[0], p[6]];
        return { kind, p, x0: Math.min(...ends), x1: Math.max(...ends) };
      });
      if (source === 'auto') source = 'pointer';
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
      window[fn]('pointerdown', onDown, { passive: true });
      window[fn]('scroll', onScroll, { passive: true });
      if (on) onScroll();
      else {
        if (frame) frame = cancelAnimationFrame(frame) || 0;
        if (source === 'auto') source = 'pointer';
        last = 0;
      }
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
