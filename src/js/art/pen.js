// The pen: a small vocabulary of marks in the manner of a 1950s graphic score.
// Ruled lines waver the way a pen does along a ruler, curves are single clean
// sweeps as from a french curve, dots and bars are inked by hand.
//
// A Sheet collects marks as SVG markup. It has no DOM dependency, so the same
// code draws in the browser and in Node (social card, still images).
//
// Classes on marks (styled in styles/art.css):
//   s     a stroke that can draw itself in (carries pathLength="1")
//   f     a filled mark that fades in
//   ev    an "event" the reading line can sound; carries data-x
//   fine / heavy   pen weights        ink / spot   plate (default is pen blue)
//   dash  dotted connecting line      ring         open notehead

import { rng } from './rng.js';

const n = (v) => +v.toFixed(1);
const TAU = Math.PI * 2;

// Catmull-Rom spline through points, emitted as cubic Béziers.
export function through(pts) {
  let d = `M${n(pts[0][0])} ${n(pts[0][1])}`;
  if (pts.length === 2) return `${d}L${n(pts[1][0])} ${n(pts[1][1])}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] || p2;
    d +=
      `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)}` +
      ` ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)}` +
      ` ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

export class Sheet {
  constructor(w, h, seed) {
    this.w = w;
    this.h = h;
    this.r = rng(seed);
    this.out = [];
  }

  // --i is the mark's horizontal position 0..1; CSS turns it into a delay so
  // a drawing is inked left to right, the way it would be read.
  _put(tag, attrs, cls, x, ev, mod = '') {
    const i = Math.max(0, Math.min(1, x / this.w)).toFixed(2);
    this.out.push(
      `<${tag} class="${cls}${ev ? ' ev' : ''}" ${attrs} style="--i:${i}"` +
        `${ev ? ` data-x="${Math.round(x)}"` : ''}${mod}/>`
    );
  }

  // `mod` tags a stroke as a modulation source for the sounded score
  // (sound.js): its kind and the numbers needed to read it at a given x.
  stroke(d, cls = '', x = 0, mod = '') {
    this._put('path', `pathLength="1" d="${d}"`, `s ${cls}`, x, false, mod);
  }

  _mod(kind, ...nums) {
    return ` data-m="${kind}" data-p="${nums.map(n).join(' ')}"`;
  }

  // A ruled line: slow wander plus a little tremor, and a slight slope error.
  wobble(x1, y1, x2, y2, amp = 1) {
    const r = this.r;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const steps = Math.max(2, Math.round(len / 44));
    const nx = -dy / len;
    const ny = dx / len;
    const p1 = r.range(0, TAU);
    const p2 = r.range(0, TAU);
    const f1 = r.range(0.5, 1.3);
    const f2 = r.range(2, 3.6);
    const tilt = r.range(-1, 1) * amp;
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const o =
        amp * (0.7 * Math.sin(p1 + t * f1 * TAU) + 0.3 * Math.sin(p2 + t * f2 * TAU)) +
        tilt * (t - 0.5) +
        r.range(-0.22, 0.22) * amp;
      pts.push([x1 + dx * t + nx * o, y1 + dy * t + ny * o]);
    }
    return through(pts);
  }

  line(x1, y1, x2, y2, cls = '', amp = 1, glide = false) {
    this.stroke(this.wobble(x1, y1, x2, y2, amp), cls, Math.min(x1, x2),
      glide ? this._mod('glide', x1, y1, x2, y2) : '');
  }

  // French curve: one cubic sweep. Clean, because the tool is.
  sweep(x1, y1, c1x, c1y, c2x, c2y, x2, y2, cls = 'fine') {
    const d = `M${n(x1)} ${n(y1)}C${n(c1x)} ${n(c1y)} ${n(c2x)} ${n(c2y)} ${n(x2)} ${n(y2)}`;
    const dash = cls.includes('dash');
    const mod = this._mod(dash ? 'trem' : 'sweep', x1, y1, c1x, c1y, c2x, c2y, x2, y2);
    if (dash) this._put('path', `d="${d}"`, `f ${cls}`, Math.min(x1, x2), false, mod);
    else this.stroke(d, cls, Math.min(x1, x2), mod);
  }

  dot(x, y, radius = 2.4, cls = '', ev = true) {
    this._put('circle', `cx="${n(x)}" cy="${n(y)}" r="${n(radius)}"`, `f ${cls}`, x, ev);
  }

  ring(x, y, radius = 3.2, cls = '', ev = true) {
    this._put('circle', `cx="${n(x)}" cy="${n(y)}" r="${n(radius)}"`, `f ring ${cls}`, x, ev);
  }

  // An inked bar (after Earle Brown): a quadrilateral that is not quite square.
  bar(x, y, len, thick, cls = 'ink', vertical = false) {
    const j = () => this.r.range(-0.6, 0.6);
    const w = vertical ? thick : len;
    const h = vertical ? len : thick;
    const d =
      `M${n(x + j())} ${n(y + j())}L${n(x + w + j())} ${n(y + j())}` +
      `L${n(x + w + j())} ${n(y + h + j())}L${n(x + j())} ${n(y + h + j())}Z`;
    this._put('path', `d="${d}"`, `f ${cls}`, x + w / 2, true);
  }

  // Square bracket opening to the right (dir 1) or left (dir -1).
  bracket(x, y, h, dir = 1, cls = 'ink') {
    const lip = 5 * dir;
    const o = () => this.r.range(-0.7, 0.7);
    this.stroke(
      `M${n(x + lip)} ${n(y + o())}L${n(x + o())} ${n(y)}L${n(x + o())} ${n(y + h)}L${n(x + lip)} ${n(y + h + o())}`,
      cls,
      x
    );
  }

  // Duration bracket lying over a span.
  span(x, y, w, cls = 'fine ink') {
    const o = () => this.r.range(-0.7, 0.7);
    this.stroke(
      `M${n(x + o())} ${n(y + 5)}L${n(x)} ${n(y + o())}L${n(x + w)} ${n(y + o())}L${n(x + w + o())} ${n(y + 5)}`,
      cls,
      x,
      this._mod('span', x, x + w)
    );
  }

  staff(x, y, w, gap = 5, cls = 'fine', lines = 5) {
    for (let i = 0; i < lines; i++) {
      // ragged ends: nobody rules five lines to exactly the same length
      const a = x + this.r.range(-3, 3);
      const b = x + w + this.r.range(-5, 5);
      this.line(a, y + i * gap, b, y + i * gap, cls, 0.7);
    }
  }

  // Time axis with tick marks, every fourth one longer.
  ruler(x, y, w, step, cls = 'fine ink') {
    this.line(x, y, x + w, y, cls, 0.6);
    let k = 0;
    for (let t = x; t <= x + w + 0.5; t += step, k++) {
      const len = k % 4 === 0 ? 7 : 3.5;
      const lean = this.r.range(-0.5, 0.5);
      this.stroke(`M${n(t)} ${n(y)}L${n(t + lean)} ${n(y - len)}`, cls, t);
    }
  }

  hairpin(x, y, w, open = 6, cls = 'fine ink') {
    this.stroke(`M${n(x + w)} ${n(y - open)}L${n(x)} ${n(y)}L${n(x + w)} ${n(y + open)}`, cls, x,
      this._mod('hair', x, x + w));
  }

  // A scatter of points: dense at the centre, thinning outward.
  cluster(cx, cy, count, sx, sy, cls = '') {
    const r = this.r;
    for (let i = 0; i < count; i++) {
      const x = cx + r.bell() * sx;
      const y = cy + r.bell() * sy;
      if (r.chance(0.16)) this.ring(x, y, r.range(2.2, 3.6), cls);
      else this.dot(x, y, r.range(0.9, 2.7), cls);
    }
  }

  // Fermata: an arc over a dot.
  fermata(x, y, size = 9, cls = 'ink') {
    this.sweep(x - size, y, x - size, y - size * 1.25, x + size, y - size * 1.25, x + size, y, cls);
    this.dot(x, y - size * 0.25, size * 0.17, cls, false);
  }

  // Final barline: thin, then thick.
  finis(x, y, h, cls = 'ink') {
    this.line(x - 5, y, x - 5, y + h, `fine ${cls}`, 0.4);
    this.line(x, y, x, y + h, `heavy ${cls}`, 0.3);
  }

  toString() {
    return this.out.join('');
  }
}
