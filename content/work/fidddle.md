---
title: Fidddle
description: Real-time polyphonic pitch detection for string instruments, as a Max external, a C++ core and a WebAssembly AudioWorklet.
kicker: Machine listening
year: "2026"
date: 2026-10-19
status: live
featured: 3
tags: [pitch detection, dsp, c++, max/msp, webassembly, cello]
links:
  - { label: Live web demo, href: "https://jamesstaub.github.io/fidddle/" }
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/fidddle" }
---

<!-- TODO(james): hero image. Suggested: a screenshot of the web demo tracking a cello double stop, or the fidddle~ help patch in Max. Save in content/media/work/fidddle/ and add a `hero:` line. -->

Fidddle is a real-time polyphonic pitch detector for string instruments. It finds up to
six notes at once in a mono signal and follows them over time. It has built-in profiles
for cello, viola, violin, contrabass, guitar and 5-string electric bass.

<!-- TODO(james): one or two sentences on why you built it and how you use it (for example, whether it feeds the improvisation system). The repo does not say, so nothing is claimed here. -->

## Four forms, one result

| Form | Use |
| --- | --- |
| Python reference | Read the algorithm, run experiments and benchmarks |
| C++17 core | No dependencies and no memory allocation while processing |
| `fidddle~` for Max 9 | Use it in a patch |
| WebAssembly AudioWorklet | Use it in a web page ([live demo](https://jamesstaub.github.io/fidddle/)) |

The Python and C++ versions produce the same note events, and a parity test checks that
they do.

## How it works

Every 5.8 ms (a hop of 256 samples at 44.1 kHz) the detector:

1. takes one long windowed FFT, sized to the lowest pitch the instrument can play;
2. whitens the spectrum and estimates a noise floor, then picks peaks;
3. scores every pitch on a 5-cent grid by harmonic salience, the summed strength of the
   peaks at its expected partials. A candidate does not need a visible fundamental;
4. explains the observed peaks as a sum of harmonic templates, adding notes one at a time
   and keeping a note only if it explains enough new energy;
5. matches the fitted notes to existing tracks, so each note keeps a stable voice slot.

The output is note-on and note-off events plus a continuous frequency and level for each
voice. In Max those are signals you can patch straight into an oscillator. In the browser
they connect to any Web Audio parameter or go out as Web MIDI.

The instrument profiles carry the physics. A plucked string is stiff, so its partials
are stretched: partial *h* sits at *h·f·√(1 + B·h²)*. A steadily bowed string locks to an
exact harmonic series. Plucked profiles require an attack before a new note is reported,
which removes ghost notes from strings that are still ringing. Bowed profiles do not.

Two parts I am pleased with:

- **Calibration.** Pluck each open string and the detector measures that string's
  inharmonicity and tuning. No recordings or annotations are needed.
- **String identification.** After calibration, the guitar profile reports which string
  played a note, by comparing the note's measured stiffness with what it learned. On
  single notes that exist on more than one string it is right 86% of the time, against
  75% for always guessing the lowest fret.

## Honest numbers

Mean analysis time is 0.2–0.4 ms per 5.8 ms hop on a laptop. An efficient mode uses about
a third of that, for patches with many instances or small boards.

It has limits and the README lists them. A note-on arrives 70–130 ms after the physical
onset, because low pitches need a long window. Low strings are often lost in dense
strummed chords. Short ghost notes still appear at note changes, mostly an octave or a
twelfth away. Benchmarks against the OrchideaSOL dataset and real DI recordings are in the
[repository](https://github.com/jamesstaub/fidddle), with the scripts that produce them.

## Credits

The algorithms are standard methods from the literature, written again from their
descriptions: Anssi Klapuri's work on harmonic salience and multiple-F0 estimation,
Harvey Fletcher's stiff-string model, and others cited in full in the README. Testing
uses [OrchideaSOL](https://www.orch-idea.org/datasets/) and
[mir_eval](https://github.com/mir-evaluation/mir_eval), and Spotify's
[Basic Pitch](https://github.com/spotify/basic-pitch) is the comparison baseline. I wrote
fidddle with a lot of help from Claude Code for the code, the experiments and the
documentation.

A companion project in the same repository, *didddle*, uses fidddle's pitch tracks to
split a signal into one signal per detected note.

Fidddle is source-available under the PolyForm Noncommercial 1.0.0 licence.
