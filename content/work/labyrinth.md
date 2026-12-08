---
title: LAB/YRI/NTH
description: Compositions made with a program that arpeggiates through a 12-dimensional lattice of interval cycles, one LFO per axis.
kicker: Composition system
year: "2022"
date: 2022-01-01
status: archive
tags: [max/msp, algorithmic composition, tonnetz, interval cycles]
links:
  - { label: "Tonnetz (Wikipedia)", href: "https://en.wikipedia.org/wiki/Tonnetz" }
  - { label: "Interval cycle (Wikipedia)", href: "https://en.wikipedia.org/wiki/Interval_cycle" }
hero:
  src: /media/work/labyrinth/12d.gif
  alt: "A dark-themed patch interface. Twelve numbered columns hold coloured bars labelled magnitude of interval and tempo of interval. To the left, a grand staff shows a single note above slow overlapping sine curves."
  caption: "The LAB/YRI/NTH patch. Each of the twelve columns is one axis of the lattice, with a depth and a rate for its LFO."
---

LAB/YRI/NTH is a collection of compositions made with a program I built for generating
and exploring high-dimensional interval lattices.

## The lattice

The program is based on the [Tonnetz](https://en.wikipedia.org/wiki/Tonnetz), the lattice
diagram of tonal space. It builds a multi-dimensional array in which each dimension is an
[interval cycle](https://en.wikipedia.org/wiki/Interval_cycle). The result is a
12-dimensional lattice where each dimension is a range of notes. The first dimension
moves in half steps, the second in whole steps, and so on up to the twelfth, which moves
in octaves.

Each point in this space is a musical note that sits at the junction of all twelve
dimensions, and it can be written as twelve coordinates. The same note can be reached by
more than one route:

| Note | Coordinates | Route |
| --- | --- | --- |
| Root | `[0,0,0,0,0,0,0,0,0,0,0,0]` | The origin |
| A fifth above | `[0,0,0,0,0,0,1,0,0,0,0,0]` | Up one position on the 7-semitone axis |
| A fifth above | `[7,0,0,0,0,0,0,0,0,0,0,0]` | Up seven positions on the 1-semitone axis |

## Playing it

The program works like an arpeggiator. There are twelve LFOs, one per axis, oscillating
at different rates. Together they output a set of coordinates, and the program looks up
the note at that point in the lattice.

By changing the rates and depths of the LFOs you can create complex rhythmic patterns and
explore the interval relationships inside the lattice.

<!-- TODO(james): where can the LAB/YRI/NTH compositions be heard? Add a link or a <media-embed> here. -->
<!-- TODO(james): confirm the program is a Max/MSP patch (the screenshot looks like one, but the old copy does not say), then keep or remove the max/msp tag. -->
