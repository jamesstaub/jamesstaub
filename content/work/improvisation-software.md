---
title: Improvisation Software
description: Realtime improvisation accompaniment systems built in MaxMSP
kicker: Performance system
year: "2014–2026"
date: 2026-11-21
tags: [max/msp, machine listening, concatenative synthesis, cello, improvisation]
links:
  - { label: "Fidddle, the pitch detector it listens with", href: /work/fidddle/ }
  - { label: "Data Knot, by Rodrigo Constanzo", href: "https://github.com/rconstanzo/data-knot" }
  - { label: "FluCoMa", href: "https://www.flucoma.org" }
  - { label: "MuBu for Max, IRCAM", href: "https://forum.ircam.fr/projects/detail/mubu/" }
  - { label: "ARC! on Bandcamp", href: "https://muddywires.bandcamp.com/album/arc" }
---

<!-- TODO(james): hero image of the current system. Suggested: the gesture-phrase-voice main patch in performance, with the gesture and layer readouts visible. Save as content/media/work/improvisation-software/gesture-phrase-voice.png and add a `hero:` block (src, alt, caption) to the frontmatter. -->

My practice as an improvisor draws on 10+ years of research and exploration of machine listening and corpus-based audio sampling. I was first exposed to these techniques at (MTF Labs 2014)[https://www.youtube.com/watch?v=PfRwfZ-8WcY] in Boston where Norbert Schnell presented MUBU for Max. I was captivated by the potential of descriptor-driven granular and concatenative synthesis and have been iterating on these concepts ever since.

In 2022 I discovered Rodrigo Constanzo's fantastic library Data Knot (then sp-tools), built on the equally fantastic Flucoma library. These projects significantly advanced this field of research and solved many of the problems that I struggled with in my realtime systems. My work today relies heavily on their efforts.

The vision of this work is to model acoustic instrumental performance closely enough that it becomes a maximally expressive way to control a computer music system.

The latest version is called *gesture-phrase-voice*. It is a Max/MSP project built on
[Data Knot](https://github.com/rconstanzo/data-knot) and my own pitch
detector, [Fidddle](/work/fidddle/).

## Two ways of hearing

The cello is heard by two detectors, and they are good at different things.

| | Onsets | Notes |
| --- | --- | --- |
| Detector | Data Knot's `dk.descriptors~` | `fidddle~` |
| Arrives | a few milliseconds after the attack | about 70–130 ms after the attack |
| Knows | that something started, and what it sounded like: loudness, brightness, noisiness, a rough pitch | which pitches are sounding, up to six at once, and when each one ends |
| Used for | triggering, and choosing a sample | the musical reading: notes, chords, gestures, harmony |

The two do not line up one to one. A slurred note change is a note with no onset. A
knock, a scratch or col legno is an onset with no note. A re-bowed note is several onsets
on one note.

Every sound the sampler makes is triggered by an onset, so the response is immediate.
Notes arrive too late to trigger anything. They describe the playing instead, and that
description shapes how the triggered voices behave.

<!-- TODO(james): image placeholder. A diagram or annotated screenshot of the two detectors on one cello phrase: onsets as ticks, fidddle~ notes as bars beneath them. Save in content/media/work/improvisation-software/ and add it here as ![alt](/media/work/improvisation-software/<file> "caption"). -->

## Reading the phrase

From those two streams the system keeps a running reading of what I am doing.

**Onset kinds.** Each onset is labelled the moment it arrives: the *start* of a phrase,
an *accent* (clearly louder than the onsets before it), an *articulation* (a real
attack), or a *continuation* (a weak onset inside a phrase, which on cello is mostly bow
changes, string crossings and slurred note changes). The line between a sharp attack and
a gentle one is learned from the last 64 onsets of my own playing.

**Gestures.** A gesture is a reading of the last second or so:

| Gesture | What it means |
| --- | --- |
| silence | nothing playing |
| glide | a pitch moving continuously in one direction (glissando, not vibrato) |
| noise | onsets with no note behind them: col legno, scratch, knocks |
| chord | different notes from the same attack |
| arpeggio | three or more notes in a row, moving by leaps or ringing on |
| drone | a long note with a later note over it, such as an open string under a melody |
| repeat | three or more quick onsets on one pitch |
| line | notes one after another |
| held | a sustained note with nothing new for a while |
| single | a note has just begun, or nothing else fits |

A playing-technique classifier, a hidden Markov model with classes for bowed, plucked,
glissando and percussive playing, can overrule the pitch tracker when it finds notes in
what is really noise.

**Layer.** A slower reading of dynamics: quiet, loud, or accents standing out over a
quieter bed. It is judged from the loudness of onsets, measured against my own recent
range, not against fixed levels.

**Harmony.** Recent notes are read for the best-fitting scale, a key, the chord the last
few notes outline as a roman numeral in that key, the direction of the move between
harmonic areas, and up to three expected next areas. A C major scale followed by a G
arpeggio reads as key C, area V, expecting I.

<!-- TODO(james): image placeholder. Screenshot of the readouts in the patch (gesture, layer, key and harmonic area) during playing. -->

## How the sampler answers

The answer comes from a corpus of recorded samples. Each onset is matched to a sample by
its timbre and rough pitch, and the reading decides everything else about the voice.

- **Which onsets play.** Weak onsets are notes in a line or an arpeggio, and are ignored
  under a held note or a chord. During a glide only clearly new events play.
- **Length.** Each voice gets a target length from running measures of my tempo: recent
  note lengths and the gaps between onsets. One overlap control sets the legato. A sample
  that is too short is slowed down to fill its target, and samples are never sped up.
- **Shape.** Accent voices are sharp. Other voices fade according to how connected the
  gesture is, longest for held notes, lines, drones and glides. Each sample also has an
  envelope class (impulsive, plucked, sustained, swelling and so on), and a plucked
  sample always keeps its attack.
- **Grains and loops.** In noisy or quiet playing, weak onsets become soft, swelling,
  overlapping events that blend into a texture. While a note is held steady, sustained
  samples loop.
- **Pitch.** Pitched samples are transposed to the note I am playing, by the shortest
  way round the octave.
- **The corpus itself.** Every few seconds the part of the corpus that can be matched is
  narrowed toward brighter or darker, louder or softer, longer or shorter, pitched or
  noisy samples, depending on where my recent playing sits in my own range.

The same reading can drive other instruments. A second adapter moves an Elektron
Octatrack between scenes and plays its crossfader, slowly, from features of the playing
such as how tonal, rhythmic, noisy or stable it is. It rests on a balanced home scene and
the playing has to ask for a departure.

<!-- TODO(james): image placeholder. A photo of the performance setup: cello, laptop and Octatrack. -->

## Built around a deadline

The response to an onset cannot wait for analysis that takes longer than the onset
itself. So the system is split by how soon each part must act.

| Tier | Runs in | Does |
| --- | --- | --- |
| Hot | native Max objects, in the scheduler thread | classifies the onset, decides whether it plays, matches a sample, sets the voice's parameters |
| Warm | JavaScript (`v8`), in the low-priority thread | listens, judges gesture, layer and harmony, and rewrites the tables the hot path reads |
| Cold | once per corpus | loads the corpus and its per-sample tables |

The trigger path reads tables that are at most one update old and never waits for a
script. A busy main thread makes the reading slightly stale, but it never delays a note.

<!-- TODO(james): audio or video of the current system in use. -->

## Earlier versions

The first versions, from 2014, were built on IRCAM's
[MuBu](https://forum.ircam.fr/projects/detail/mubu/) package for Max/MSP, a toolkit for
corpus-based concatenative synthesis and descriptor analysis. In 2022 I found Rodrigo
Constanzo's SP-Tools, since superseded by Data Knot, a set of machine-learning tools
made for low latency, and rebuilt the system around it. Those versions used onset
detection, pitch and timbre descriptors and timbre classification to select and trigger
phrases from a corpus. The album [ARC!](/music/arc/) is a recording of that system, and
the [machine listening demos](/music/machine-listening-demos/) document the work between
2018 and 2024.

### Window Dressing (2025)

I performed *Window Dressing*, an improvisation for cello and that accompaniment system,
at the International Computer Music Conference in Boston in 2025. The system analysed
pitch, harmony, rhythm, dynamics and timbre over short, medium and long time windows,
and drove concatenative synthesis, physical modelling and other processing of the live
sound.

![A Max/MSP patch with two corpus players side by side. Each has descriptor filters for duration, loudness, centroid and pitch, a scatter plot of coloured dots, and a waveform display. Buttons at the top read bow_sustain, bow_rhythm, pluck and tremolo.](/media/work/improvisation-software/data-knot.png "The Window Dressing performance patch. Each coloured dot is a slice of recorded sound, placed by its timbre; the cello's playing selected which ones were heard.")

The programme note set out two goals that have not changed since:

> The first is to free the performer from traditional controllers like MIDI keyboards or
> foot switches, enabling full immersion in the music and fostering a more mindful,
> intuitive collaboration. The second is to ensure the audience can intuitively perceive
> the connection between the performer's gestures and the sound being generated.

It also said where machine learning sat in the piece:

> Unlike the generative AI art that is quickly becoming ubiquitous in media, the machine
> learning techniques employed in this piece function more as a translator than a
> creator. They refine raw audio signals into musically meaningful data, which is then
> used to control conventional synthesis techniques such as samplers, oscillators, delays
> etc.

Programming a system like this is akin to composing a score, except that the musical
language is a set of causes and effects that changes with the performance. The cello is
the only controller; the gestures and articulation are the instructions.

<!-- TODO(james): a video or audio excerpt of Window Dressing, and a photo from the ICMC performance. -->
