---
title: Basic Pitch for Max/MSP
description: A Node for Max wrapper that runs Spotify's Basic Pitch polyphonic audio-to-MIDI model from inside a Max patch.
kicker: Max/MSP tool
year: "2025"
date: 2025-01-01
status: archive
tags: [max/msp, node for max, audio-to-midi, transcription]
links:
  - { label: Source on GitHub, href: "https://github.com/jamesstaub/basic-pitch-n4m" }
  - { label: "Basic Pitch, by Spotify", href: "https://github.com/spotify/basic-pitch" }
  - { label: "basicpitch.cpp, by Sevag H", href: "https://github.com/sevagh/basicpitch.cpp" }
---

[Basic Pitch](https://github.com/spotify/basic-pitch) is a polyphonic audio-to-MIDI
algorithm developed by Spotify. I built a small wrapper so it can be used in a Max patch.

The wrapper uses Node for Max to run Basic Pitch through the command-line tool from
[basicpitch.cpp](https://github.com/sevagh/basicpitch.cpp) by Sevag H (the wrapper
relies on my fork of it). It takes WAV files by default, and can convert other formats first if ffmpeg is
installed. It is built and tested on macOS only.

<!-- TODO(james): a screenshot of the Max patch, or a short before/after audio example. -->
