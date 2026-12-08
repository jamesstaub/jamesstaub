// The score, sounded. A small Web Audio instrument that the reading line plays.
//
//   dots, rings     short enveloped blips: sawtooth through a lowpass, tuned to
//                   a harmonic of one low fundamental chosen by height
//   bars            pink noise through a bank of bandpass filters on the
//                   harmonics of the bar's pitch; longer bars last longer
//   curves, lines   do not sound: they modulate what does (see `modulate`)
//
// How the drawing maps to sound:
//   height on the sheet    pitch (top is high), snapped to the harmonic series
//   position left-right    stereo position
//   dot radius             loudness and brightness
//   open notehead (ring)   a softer attack and a long ring
//   second plate (spot)    an accent: doubled at the octave, held longer
//   bar thickness          width of the noise bands (thick is breathier)
//   upright bar            a short burst over a wide stack of harmonics
//   solid sweep            vibrato and filter opening that follow its height
//   dotted sweep           tremolo whose rate follows its height
//   ruled point-to-point   a slow pitch bend along its slope
//   hairpin                crescendo across its length
//   duration bracket       everything under it is held longer
//   reading speed          how hard the marks are struck
//
// Nothing here runs until the reader clicks the score.

import { rng } from './rng.js';

const MAX_VOICES = 26;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// Sets of harmonics a page may be tuned to; the seed picks one.
const MODES = [
  [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24],
  [2, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23],
  [2, 3, 4, 6, 8, 9, 12, 16, 18, 24],
  [3, 4, 5, 7, 8, 10, 11, 14, 16, 20, 22],
];

function pinkNoise(ctx) {
  // Paul Kellet's filter over white noise; two seconds, looped.
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return buf;
}

export function createSound(seed) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;

  const r = rng(`${seed}/sound`);
  const f0 = r.pick([49, 55, 61.74, 65.41, 73.42]);
  const mode = r.pick(MODES);

  let ctx = null;
  let noise = null;
  let voices = 0;
  let sustain = 1;
  let n = {}; // audio nodes

  // height 0 (bottom) .. 1 (top) -> a frequency on the harmonic series
  const pitch = (v) => {
    const want = Math.pow(2, 1 + clamp(v, 0, 1) * 3.6);
    let best = mode[0];
    for (const h of mode) if (Math.abs(h - want) < Math.abs(best - want)) best = h;
    return f0 * best;
  };

  function build() {
    ctx = new AC();
    noise = pinkNoise(ctx);

    n.mix = ctx.createGain();
    n.tone = ctx.createBiquadFilter(); // the filter the sweeps open and close
    n.tone.type = 'lowpass';
    n.tone.frequency.value = 2600;
    n.tone.Q.value = 0.7;
    n.trem = ctx.createGain(); // AM
    n.swell = ctx.createGain(); // hairpins
    n.out = ctx.createGain();
    n.out.gain.value = 2.2;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 4;

    // a short echo, so marks ring the way the drawing lets them decay
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.23;
    const back = ctx.createGain();
    back.gain.value = 0.28;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1800;
    const send = ctx.createGain();
    send.gain.value = 0.22;

    n.mix.connect(n.tone).connect(n.trem).connect(n.swell).connect(n.out).connect(comp).connect(ctx.destination);
    n.swell.connect(send).connect(echo).connect(damp).connect(back).connect(echo);
    damp.connect(n.out);

    // tremolo (AM): an LFO into the gain of n.trem
    n.tremLfo = ctx.createOscillator();
    n.tremLfo.frequency.value = 6;
    n.tremDepth = ctx.createGain();
    n.tremDepth.gain.value = 0;
    n.tremLfo.connect(n.tremDepth).connect(n.trem.gain);
    n.tremLfo.start();

    // vibrato (FM): an LFO, in cents, into every oscillator and band filter
    n.vibLfo = ctx.createOscillator();
    n.vibLfo.frequency.value = 5;
    n.vib = ctx.createGain();
    n.vib.gain.value = 0;
    n.vibLfo.connect(n.vib);
    n.vibLfo.start();

    // pitch bend, in cents
    n.bend = ctx.createConstantSource();
    n.bend.offset.value = 0;
    n.bend.start();
  }

  const claim = (node, seconds) => {
    voices++;
    setTimeout(() => {
      voices--;
      node.disconnect();
    }, seconds * 1000 + 120);
  };

  const pan = (x) => {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (p.pan) p.pan.value = clamp(x * 2 - 1, -1, 1) * 0.8;
    return p;
  };

  // A dot or a ring. m: { x, y (0..1 from the top), r, ring, spot }
  function blip(m, vel) {
    if (voices >= MAX_VOICES) return;
    const t = ctx.currentTime;
    const f = pitch(1 - m.y);
    const size = clamp(m.r / 4, 0.2, 3.2);
    const peak = clamp(0.045 + size * 0.035, 0.04, 0.2) * (0.45 + vel * 0.75) * (m.spot ? 1.25 : 1);
    const attack = m.ring ? 0.035 : 0.004;
    const decay = m.ring ? 0.3 : 0.07 + size * 0.03;
    const hold = m.ring ? 0.5 : 0.22;
    const release = (m.ring ? 1.1 : 0.16) * (m.spot ? 2 : 1) * (0.7 + size * 0.5) * sustain;
    const end = t + attack + decay + release;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = m.ring ? 2 : 5;
    const open = f * (3 + size * 1.5 + vel * 5);
    filter.frequency.setValueAtTime(Math.min(open, 12000), t);
    filter.frequency.exponentialRampToValueAtTime(Math.min(f * 1.4, 9000), t + attack + decay + release * 0.5);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t + attack);
    amp.gain.exponentialRampToValueAtTime(Math.max(peak * hold, 0.0006), t + attack + decay);
    amp.gain.exponentialRampToValueAtTime(0.0004, end);

    const place = pan(m.x);
    for (const mult of m.spot ? [1, 2] : [1]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = f * mult;
      osc.detune.value = mult === 2 ? 6 : 0;
      n.vib.connect(osc.detune);
      n.bend.connect(osc.detune);
      const level = ctx.createGain();
      level.gain.value = mult === 2 ? 0.4 : 1;
      osc.connect(level).connect(filter);
      osc.start(t);
      osc.stop(end + 0.05);
    }
    filter.connect(amp).connect(place).connect(n.mix);
    claim(place, end - t);
  }

  // An inked bar. m: { x, y, len, thick, vertical, spot }
  function bar(m, vel) {
    if (voices >= MAX_VOICES - 4) return;
    const t = ctx.currentTime;
    const base = pitch(1 - m.y) / (m.vertical ? 2 : 1);
    const dur = clamp((m.vertical ? 0.1 : 0.16) + m.len * (m.vertical ? 0.006 : 0.024), 0.1, 1.9) * sustain;
    const attack = m.vertical ? 0.004 : clamp(dur * 0.18, 0.02, 0.2);
    const release = clamp(dur * 0.6, 0.12, 1.4);
    const end = t + attack + dur + release;
    // a thin bar is a narrow, pitched whistle; a thick one is breath
    const q = clamp(70 / (1 + m.thick * 1.6), 6, 60);
    const bands = m.vertical ? 8 : 5;
    const peak = (m.vertical ? 0.5 : 0.9) * (0.5 + vel * 0.6) * (m.spot ? 1.4 : 1) * Math.sqrt(q / 14);

    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(peak, t + attack);
    amp.gain.setValueAtTime(peak, t + attack + dur);
    amp.gain.exponentialRampToValueAtTime(0.0004, end);
    const place = pan(m.x);

    for (let i = 1; i <= bands; i++) {
      const f = base * i;
      if (f > 11000) break;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = f;
      band.Q.value = q;
      n.vib.connect(band.detune);
      n.bend.connect(band.detune);
      const level = ctx.createGain();
      level.gain.value = 1 / Math.pow(i, m.vertical ? 0.4 : 0.9);
      src.connect(band).connect(level).connect(amp);
    }
    amp.connect(place).connect(n.mix);
    src.start(t, Math.random() * 1.5);
    src.stop(end + 0.05);
    claim(place, end - t);
  }

  // What the curves under the reading line are asking for.
  //   sweeps, trems: heights 0..1 (1 is the top) of solid and dotted sweeps
  //   bend: -1..1, swell: 0..1 or null, held: under a duration bracket
  function modulate({ sweeps, trems, bend, swell, held }) {
    const t = ctx.currentTime;
    const to = (param, v, tc = 0.06) => param.setTargetAtTime(v, t, tc);
    const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;

    if (sweeps.length) {
      const v = avg(sweeps);
      to(n.tone.frequency, 500 * Math.pow(2, v * 3.8)); // 500 Hz .. 7 kHz
      to(n.vib.gain, Math.min(34, 9 * sweeps.length + 6)); // cents
      to(n.vibLfo.frequency, 3 + v * 5);
    } else {
      to(n.tone.frequency, 2600, 0.2);
      to(n.vib.gain, 0, 0.15);
    }
    if (trems.length) {
      const depth = Math.min(0.45, 0.22 + 0.12 * trems.length);
      to(n.tremDepth.gain, depth);
      to(n.trem.gain, 1 - depth);
      to(n.tremLfo.frequency, 4 + avg(trems) * 11);
    } else {
      to(n.tremDepth.gain, 0, 0.15);
      to(n.trem.gain, 1, 0.15);
    }
    to(n.bend.offset, bend * 180, 0.08); // cents
    to(n.swell.gain, swell === null ? 1 : 0.55 + swell * 0.85, 0.08);
    sustain = held ? 2.4 : 1;
  }

  return {
    get on() {
      return !!ctx && ctx.state === 'running';
    },
    // must be called from a user gesture
    start() {
      if (!ctx) build();
      if (ctx.state !== 'running') ctx.resume();
    },
    blip,
    bar,
    modulate,
  };
}
