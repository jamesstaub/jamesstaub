---
title: Euclip
description: A browser drum machine and live-coding environment where every track is a short, editable Web Audio script.
kicker: Web instrument
year: "2018–present"
date: 2018-01-01
status: live
featured: 1
tags: [web audio, live coding, drum machine, euclidean rhythm, ember, rails]
links:
  - { label: euclip.app, href: "https://euclip.app" }
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/euclip" }
  - { label: "cracked-up, the audio library", href: "https://github.com/jamesstaub/cracked-up" }
  - { label: "I Dropped My Phone The Screen Cracked, by Bill Orcutt", href: "https://github.com/billorcutt/i_dropped_my_phone_the_screen_cracked" }
---

<!-- TODO(james): hero screenshot of the current euclip.app (a project with a few tracks, one script open). Save as content/media/work/euclip/console.png and add a `hero:` line. -->

Euclip is a drum machine with its wires exposed. It runs in the browser at
[euclip.app](https://euclip.app), and it is part DAW, part groove box and part live-coding
environment. You can make beats with it, design signal chains with the Web Audio API, and
program algorithmic musical logic. It comes with a large library of vintage drum machine
sounds.

## How it works

A project is a set of tracks, as in any DAW. The difference is that each track is defined
by ordinary JavaScript that you can read and change while it plays. A track's script
builds its signal chain:

```js
__()
  .sampler({ id: 'kick', buffer: 'kick' })
  .lowpass({ id: 'filter', frequency: 2000, q: 6 })
  .gain({ id: 'level', gain: 0.8 })
  .to('channel');

slider('#filter', 'frequency');
knob('#level', 'gain', { label: 'Level' });
```

Running the script tells Euclip what exists. It draws a control for each parameter the
script declares and a step grid for each sequence. From there the two halves stay out of
each other's way: structure lives in the code, and values (slider positions, step
patterns, per-step automation) live in the project. Moving a slider never rewrites your
code, and editing the code never loses your slider positions. An edit rebuilds only that
script, so the rest of the project keeps playing.

You do not have to write code to use it. Adding a track or an effect from the menus is a
code edit that Euclip makes for you, and the result is the same readable script.

Around that core the app has:

- step grids with pattern generators: Euclidean, binary, on/off and sieve patterns, with
  rotate, reverse and invert
- per-step lanes for changing a parameter on each step
- a waveform editor with slicing, and a synth editor with a keyboard and scope
- a signal-chain view of each track that edits the script
- a sound browser, a script reference, and a phone layout
- projects stored in the browser, with export to and import from a file

## What I built

The application: an [Ember](https://emberjs.com) client in TypeScript, built with Vite,
with [CodeMirror](https://codemirror.net) script editors, and a Rails JSON:API back end on
Postgres. The current version is a full rewrite of the first one.

I also wrote the audio library underneath it. Euclip began in 2018 as a wrapper around
[I Dropped My Phone The Screen Cracked](https://github.com/billorcutt/i_dropped_my_phone_the_screen_cracked),
Bill Orcutt's Web Audio library, which uses method chaining and CSS-style selectors to
create and connect audio nodes: `__().sine().dac().play()` is hello world. Euclip now runs
on [cracked-up](/work/cracked-up/), my ground-up TypeScript rewrite
of that library. It keeps Bill's `__` object and selectors, which are the reason any of
this is pleasant to type. It is not compatible with the original.
