---
title: Pink Trombone for Max/MSP
description: OSC control for Neil Thapen's Pink Trombone vocal synthesizer, so it can be played from a Max patch.
kicker: Max/MSP tool
year: "2018"
date: 2018-01-01
status: archive
tags: [max/msp, osc, web audio, vocal synthesis, node]
links:
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/pink-trombone-osc" }
  - { label: "Pink Trombone, by Neil Thapen", href: "https://dood.al/pinktrombone/" }
  - { label: "Pink Trombone rewrite, by zakaton", href: "https://github.com/zakaton/Pink-Trombone" }
---

[Pink Trombone](https://dood.al/pinktrombone/) is Neil Thapen's interactive vocal
synthesizer for the browser. I added OSC
support so it can be controlled from Max/MSP, Pure Data, Processing or anything else that
sends OSC.

<media-embed provider="youtube" id="2rSIa1-CUTI" title="Pink Trombone for Max/MSP demo"
  href="https://www.youtube.com/watch?v=2rSIa1-CUTI"></media-embed>

## How it works

A small Node server serves the page and forwards OSC messages to a modified Pink Trombone
over a websocket. The purpose is to give music and media composition programs an interface
to the instrument.

This version uses [zakaton's rewrite](https://github.com/zakaton/Pink-Trombone) of the
original code. That rewrite moved the synthesis from the ScriptProcessorNode, which had
performance problems, to Web Audio worklets.

Thanks to the `jweb~` object in Max 9, Pink Trombone can now be embedded right in a Max
patch, with its audio piped wherever you want it.

<!-- TODO(james): a screenshot of the Max patch with Pink Trombone embedded via jweb~. -->
