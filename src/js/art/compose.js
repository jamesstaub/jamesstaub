// Compositions: what gets drawn in each decoration slot. Positions are worked
// out as fractions of the slot so a drawing keeps its character when the slot
// is resized, and mark counts scale with width so a phone is not crowded.

import { Sheet } from './pen.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Masthead: a system of manuscript staff with a few events and one long sweep.
function masthead(s) {
  const { w, h, r } = s;
  const gap = clamp(h / 9, 4, 7);
  const top = (h - gap * 4) / 2;
  const k = clamp(w / 1100, 0.4, 1.2);

  s.bracket(3, top - 3, gap * 4 + 6, 1, 'ink');
  s.staff(10, top, w - 14, gap, 'fine');

  // the sweep, over the staff
  const a = r.range(0.08, 0.3) * w;
  const b = r.range(0.62, 0.95) * w;
  s.sweep(a, h - 3, a + (b - a) * r.range(0.15, 0.4), -h * r.range(0.5, 1.1),
    a + (b - a) * r.range(0.6, 0.85), h * r.range(1.1, 1.7), b, r.range(2, h * 0.4), 'fine ink');

  const groups = Math.max(2, Math.round(4 * k));
  for (let g = 0; g < groups; g++) {
    const cx = ((g + r.range(0.25, 0.75)) / groups) * (w - 60) + 30;
    const kind = r.int(0, 3);
    if (kind === 0) {
      s.cluster(cx, top + gap * 2, r.int(4, 8), 22, gap * 2.2);
    } else if (kind === 1) {
      const y = top + gap * r.int(0, 3) + gap * 0.15;
      s.bar(cx, y, r.range(18, 54), gap * 0.7, 'ink');
      if (r.chance(0.6)) s.bar(cx + r.range(20, 60), y + gap * r.pick([-1, 1, 2]), r.range(8, 26), gap * 0.7, 'ink');
    } else if (kind === 2) {
      for (let i = 0, x = cx; i < r.int(2, 4); i++, x += r.range(9, 20)) {
        s.dot(x, top + gap * r.int(0, 8) * 0.5, gap * 0.42, 'ink');
      }
    } else {
      s.span(cx, top - 6, r.range(40, 110));
      s.ring(cx + r.range(10, 30), top + gap * r.int(1, 3), gap * 0.5, 'ink');
    }
  }
  s.dot(r.range(0.55, 0.9) * w, top + gap * r.int(0, 4), gap * 0.62, 'spot');
}

// Rule: one hand-ruled line across the measure with a small event on it.
function rule(s) {
  const { w, h, r } = s;
  const y = h / 2;
  s.line(0, y, w, y, 'ink', 0.9);
  const x = r.range(0.2, 0.8) * w;
  const kind = r.int(0, 2);
  if (kind === 0) {
    s.ring(x, y, 3.4, 'ink');
    s.dot(x + r.range(12, 24), y - 4.5, 1.7, 'spot');
  } else if (kind === 1) {
    for (let i = 0; i < 4; i++) s.stroke(`M${(x + i * 6).toFixed(1)} ${y + 5}L${(x + i * 6 + 1).toFixed(1)} ${y - 5}`, 'fine ink', x);
    s.dot(x + 34, y, 2.3, 'spot');
  } else {
    const span = r.range(40, 90);
    s.sweep(x, y, x + span * 0.25, y - h * 0.9, x + span * 0.75, y - h * 0.9, x + span, y, 'fine');
    s.dot(x + span / 2, y - h * 0.22, 1.9, 'spot');
  }
}

// Colophon: the system thins out and stops at a final barline under a fermata.
function colophon(s) {
  const { w, h, r } = s;
  const gap = clamp(h / 10, 4, 6);
  const top = (h - gap * 4) / 2 + 3;
  const end = w - 4;
  for (let i = 0; i < 5; i++) {
    // lines enter at different points, all arrive at the barline
    const start = i === 2 ? 0 : r.range(0, 0.35) * w;
    s.line(start, top + i * gap, end - 5, top + i * gap, 'fine', 0.7);
  }
  const count = Math.round(clamp(w / 90, 4, 12));
  for (let i = 0; i < count; i++) {
    // events thin toward the end
    const t = Math.pow(r(), 1.8);
    const x = 10 + t * (w - 90);
    if (r.chance(0.2)) s.ring(x, top + gap * r.int(0, 8) * 0.5, gap * 0.5, 'ink');
    else s.dot(x, top + gap * r.int(0, 8) * 0.5, r.range(1.2, gap * 0.45), 'ink');
  }
  s.sweep(w * 0.3, top + gap * 4 + 6, w * 0.5, top + gap * 4 + 16, w * 0.75, top - 12, end - 22, top + gap, 'fine ink');
  s.fermata(end - 24, top - 2, 8, 'spot');
  s.finis(end, top, gap * 4, 'ink');
}

// The home-page score: time runs left to right along a ruler; above it lie
// staff fragments, french-curve sweeps, point clusters, inked bars, brackets.
function score(s) {
  const { w, h, r } = s;
  const k = clamp(w / 1100, 0.34, 1.25);
  const m = clamp(w * 0.02, 8, 22);
  const base = h - m - 6;
  const field = base - 26;

  s.ruler(m, base, w - m * 2, clamp((w - m * 2) / Math.round(48 * k + 8), 10, 26));

  // staff fragments
  const gap = clamp(h / 46, 4.5, 7);
  const staves = Math.max(2, Math.round(3 * k));
  const anchors = [];
  for (let i = 0; i < staves; i++) {
    const len = r.range(0.22, 0.42) * w;
    const x = clamp(((i + r.range(0, 0.6)) / staves) * w, m + 8, w - len - m);
    // stratified, so fragments rarely lie on top of one another
    const y = m + 8 + (((i * 0.41 + r.range(0, 0.22)) % 0.78) + 0.02) * (field - gap * 4 - m);
    s.bracket(x - 7, y - 3, gap * 4 + 6, 1, 'ink');
    s.staff(x, y, len, gap, 'fine');
    anchors.push([x, y, len]);
    // noteheads on the fragment
    for (let j = 0, nx = x + r.range(10, 30); j < r.int(3, 7) && nx < x + len - 8; j++, nx += r.range(12, 46)) {
      const ny = y + gap * r.int(-1, 9) * 0.5;
      if (r.chance(0.25)) s.ring(nx, ny, gap * 0.52, 'ink');
      else s.dot(nx, ny, gap * 0.46, 'ink');
    }
    if (r.chance(0.7)) s.hairpin(x + r.range(0.1, 0.5) * len, y + gap * 4 + 12, r.range(30, 70), 5);
  }

  // long sweeps across the field
  const sweeps = Math.max(3, Math.round(5 * k));
  for (let i = 0; i < sweeps; i++) {
    const x1 = r.range(-0.02, 0.3) * w;
    const x2 = r.range(0.6, 1.02) * w;
    const y1 = r.range(0.05, 0.95) * field;
    const y2 = r.range(0.05, 0.95) * field;
    s.sweep(x1, y1, x1 + (x2 - x1) * r.range(0.1, 0.45), r.range(-0.5, 1.4) * field,
      x1 + (x2 - x1) * r.range(0.55, 0.9), r.range(-0.5, 1.4) * field, x2, y2,
      i === 0 ? 'ink' : r.chance(0.3) ? 'fine dash' : 'fine');
  }

  // straight ruled lines from point to point, a dot at each end
  const rules = Math.max(2, Math.round(3 * k));
  for (let i = 0; i < rules; i++) {
    const x1 = r.range(0.04, 0.6) * w;
    const y1 = r.range(0.1, 0.9) * field;
    const x2 = x1 + r.range(0.12, 0.36) * w;
    const y2 = r.range(0.1, 0.9) * field;
    s.line(x1, y1, Math.min(x2, w - m), y2, 'fine ink', 1, true);
    s.dot(x1, y1, 2.2, 'ink');
    s.ring(Math.min(x2, w - m), y2, 3, 'ink');
  }

  // clusters, some held in a bracket
  const clusters = Math.max(2, Math.round(4 * k));
  for (let i = 0; i < clusters; i++) {
    const cx = ((i + r.range(0.2, 0.8)) / clusters) * (w - m * 4) + m * 2;
    const cy = r.range(0.2, 0.8) * field;
    const sx = r.range(16, 44);
    const sy = r.range(14, 34);
    s.cluster(cx, cy, r.int(6, 15), sx, sy);
    if (r.chance(0.5)) s.bracket(cx - sx - 8, cy - sy, sy * 2, 1, 'ink');
    if (r.chance(0.4)) s.span(cx - sx, cy - sy - 9, sx * 2);
  }

  // inked bars
  const bars = Math.round(11 * k) + 2;
  for (let i = 0; i < bars; i++) {
    const vertical = r.chance(0.22);
    const len = r.range(8, 64) * (vertical ? 0.6 : 1);
    s.bar(r.range(m, w - m - 70), r.range(m, field - 40), len, r.range(2, 8),
      i === 1 ? 'spot' : 'ink', vertical);
  }

  // one large point of the second plate
  s.dot(r.range(0.55, 0.88) * w, r.range(0.18, 0.5) * field, clamp(h * 0.035, 7, 13), 'spot');
}

const kinds = { masthead, rule, colophon, score };

// Returns the inner SVG markup for a slot of the given size.
export function compose(kind, w, h, seed) {
  const sheet = new Sheet(w, h, seed);
  (kinds[kind] || rule)(sheet);
  return sheet.toString();
}
