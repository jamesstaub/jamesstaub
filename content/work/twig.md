---
title: Twig
description: A browser synthesizer that applies one overtone series to pitch, timbre, filters and rhythm. Twelve voices, seventeen tuning systems.
kicker: Web instrument
year: "2025–present"
date: 2025-09-25
status: live
featured: 2
tags: [web audio, additive synthesis, tuning, wavetables, max for live]
links:
  - { label: tonewheelgenerator.com, href: "https://tonewheelgenerator.com" }
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/twig" }
---

<!-- TODO(james): hero screenshot of tonewheelgenerator.com with the tonewheel and drawbars visible. Save as content/media/work/twig/twig.png and add a `hero:` line. The image below is only the app's small tonewheel graphic. -->

Twig is the **t**one **w**heel **i**nterval **g**enerator: an additive synthesizer that
runs in the browser at [tonewheelgenerator.com](https://tonewheelgenerator.com). You
choose a fundamental frequency and a set of ratios, and it generates one voice per ratio.
Twelve drawbars set the level of each voice, so you build a timbre by mixing partials
directly, the way a Hammond organ's drawbars do.

![Screenshot of twig user interface.](/media/work/twig/ui.png)

## One idea, applied everywhere

The instrument takes a single idea, a series of frequencies related to a fundamental by
fixed ratios, and uses it for everything.

**Pitch.** The set of ratios is an *overtone system*. Twig ships with seventeen: the
harmonic series and its odd-only version, stretched and compressed spectra, a stiff
string, measured instruments (a glockenspiel bar, a gamelan bonang, a church bell), the
golden ratio that John Chowning used in *Stria*, Harry Partch's otonality, the
Bohlen–Pierce scale, Hammond and pipe-organ registrations, and an acoustic tube model.
A subharmonic switch inverts any of them into an undertone series.

**Filters.** Each voice has its own resonant filter, and its cutoff is not set in hertz.
It is set as a partial of the voice's own frequency in the current system, so the filter
bank mirrors the overtone system one level down and follows the fundamental wherever it
goes. A fourth filter type, *series*, is a comb with a resonant peak at every partial of
the system. On the harmonic series that is a classic comb filter. On an inharmonic system
the teeth follow that system's spacing, which a conventional comb cannot do.

**Time.** Envelope stages are measured in cycles of the voice's own pitch, not seconds,
so upper partials die away faster than the fundamental, as they do on a struck object.

**Rhythm.** A voice at 2 Hz is not a note. It is a pulse. Every voice has a sequencer
that counts its own waveform cycles, so two voices at 2:3 play a 2:3 polyrhythm without
being told to. Patterns can be Euclidean, alternating, probabilistic or typed in. Low
voices can send MIDI notes, and one voice can be the MIDI clock, so external gear runs at
the tempo of a partial.

## Feeding it back into itself

The timbre on the drawbars can be baked into a single wavetable, which then becomes a
waveform any voice can play. Twelve voices playing a baked twelve-partial waveform give
144 partials. The same timbre can be rendered as an impulse response and used for
per-voice convolution. Baking is done in the frequency domain, with each partial placed
on an exact bin, so the loop is seamless. Wavetables and impulse responses export as WAV
files for use in other instruments.

There is more: FM between voices at ratios set by the system, sample playback tuned to
the system, audio input and noise through the bank as a tuned resonator, presets that
crossfade (including between two overtone systems), and a recorder that captures audio
stems, MIDI and the tonewheel animation together.
