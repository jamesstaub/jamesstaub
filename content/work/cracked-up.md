---
title: cracked-up
description: A TypeScript library for building and sequencing Web Audio graphs with CSS-style selectors, made for live coding.
kicker: Audio library
year: "2026"
date: 2026-11-11
status: wip
tags: [web audio, live coding, typescript, sequencing, audio worklet]
links:
  - { label: Live demo, href: "https://jamesstaub.github.io/cracked-up/" }
  - { label: Docs, href: "https://jamesstaub.github.io/cracked-up/docs.html" }
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/cracked-up" }
  - { label: "I Dropped My Phone The Screen Cracked, by Bill Orcutt", href: "https://github.com/billorcutt/i_dropped_my_phone_the_screen_cracked" }
---

cracked-up is a library for building and sequencing sound in the browser with the Web
Audio API, made for live coding. You chain audio nodes together and find them again with
CSS-style selectors:

```js
__().saw({ id: 'bass', gate: 'closed' }).lowpass({ id: 'filter', frequency: 500, q: 6 }).gain(0.25).to('main');

__.transport.sequence('bass', { steps: [55, 0, 55, 82.4], step: '1/8' }, (ev) => {
  if (ev.value) __('#bass').set({ frequency: ev.value }).trigger({ duration: ev.duration * 0.6 });
});
```

It is a ground-up TypeScript rewrite of Bill Orcutt's
[I Dropped My Phone The Screen Cracked](https://github.com/billorcutt/i_dropped_my_phone_the_screen_cracked)
(2014). It keeps that library's idea, the `__` object and its selectors, but it is not
compatible with it: old Cracked code will not run unchanged. It is the audio engine under
[Euclip](/work/euclip/).

It is pre-alpha. It is not on npm yet, and names and behaviour may still change.

## Try it

The demo below is the library's own editor. The code re-runs as you type; press "Start audio" in
the frame to start the audio. It is also at
[jamesstaub.github.io/cracked-up](https://jamesstaub.github.io/cracked-up/) if you want
it full-size.

<iframe src="https://jamesstaub.github.io/cracked-up/" title="cracked-up live demo: a code editor that plays what you type" height="640" loading="lazy" allow="autoplay"></iframe>

The [docs](https://jamesstaub.github.io/cracked-up/docs.html) have a guide, a helper
reference, and a reference for every node type that is generated from the library itself.
Every example there has a "Try it" link into the demo.

<!-- TODO(james): one or two sentences on why you rewrote Cracked rather than patching it, and what Euclip needed that the original could not do. -->

## What is in it

- **No global state.** Everything belongs to an engine you create on your own audio
  context. Scopes give each script or track its own ids, and selections are immutable, so
  code in one callback cannot disturb another.
- **Buses with inserts.** Chains mix into named buses. Calling a node type on a bus puts
  that effect inside it, and a send starts a new chain from a copy of the bus output, for
  parallel effects and recording.
- **A transport with tight timing.** Sequences, polyrhythm, swing and tempo changes are
  scheduled ahead of time on the audio clock. A playing sequence can be changed in place
  and followed step by step by code that did not make it.
- **Rebuilding in place.** Re-run changed code and only the difference is applied: what
  you did not touch keeps sounding. A build is all or nothing, so code that throws leaves
  the previous version playing exactly as it was.
- **Parameters with metadata**, so a host application can build controls, and values can
  be ramped, offset, modulated, or glided to follow a fader without clicks.
- **Offline rendering.** The same code renders faster than real time. That is how stems
  and WAV files are made, and how the library is tested.

## Node types

Oscillators, a sampler with slices, filters, delays, distortion, envelopes, modulators,
two synths, a recorder, a looper, live input, a multiband compressor and a tape delay.
Sampler voices fade in and out, so short grains and cut voices do not click. You can
define your own node types and macros.

## Entry points

The core has no dependencies. The rest is split so an application imports only what it
uses.

| Import | What it is |
| --- | --- |
| `cracked-up` | The engine, node and macro definitions, and the types |
| `cracked-up/util` | Composing helpers: Euclidean rhythms, pattern transforms, sieves, scales and chords, seeded randomness, WAV encoding, waveform data, onsets and slices |
| `cracked-up/remote` | The same scripting API for code running in a sandboxed frame or Worker, for apps where people share scripts |
| `cracked-up/midi` | Notes and controllers in and out, and clock sync both ways |
| `cracked-up/editor` | A code editor to embed, built on CodeMirror 6, with completion and hover documentation for node types, parameters, selectors and helpers |
| `cracked-up/inspect` | A live drawing of a scope's nodes, buses and connections, with a level meter on every output |

The library draws no waveforms itself, but it provides what a waveform editor needs:
min and max data for drawing a sound at any zoom, onset detection, slice boundaries as
editable data, loop points, and the play position of a sampler's voices.

## Credits

The idea, the `__` object and the selector syntax come from Bill Orcutt's
*I Dropped My Phone The Screen Cracked*, released under the MIT licence in 2014.
cracked-up is also MIT-licensed.
