---
title: ListenUp
description: A work-in-progress web app for composing audio-analysis pipelines, starting with a tool that slices and clusters sample libraries.
kicker: Work in progress
year: "2025–present"
date: 2025-09-25
draft: true
status: wip
tags: [machine listening, audio analysis, librosa, flucoma, python]
---

ListenUp is a web application I am building for composing audio-processing routines out
of small steps. It is not public yet. This is a note on what it is for.

## The idea

ListenUp is tool for composing pipelines for batch audio processing.

A pipeline starts from an audio file or a folder of files. You add operations to it, and
each operation is a step: slice, analyse, convert, mix down, save. The pipeline is shown
as a graph. Steps connect by the type of thing they produce and consume, so one output
can fan out to several operations in parallel and several results can fan back in. When
a step finishes you can audition or download what it made: audio, a table of analysis
data, a spectrogram.

Behind the graph, each operation runs in a small service that wraps an existing toolkit,
currently [librosa](https://librosa.org) and [FluCoMa](https://www.flucoma.org). A step
whose inputs and parameters have not changed is not run again, so you can adjust the
cheap end of a pipeline without repeating the expensive analysis at the start.

## SampleBrain

The first complete routine is SampleBrain, which organises a corpus of sounds:

1. slice every file at its onsets;
2. measure each slice: MFCCs, chroma, loudness, and the shape of its amplitude envelope;
3. embed the slices with UMAP and cluster them with k-means;
4. thin and sort the result, and export the slices into one folder per cluster.

The output is a sample library sorted by what the sounds are like, not by which file they
came from. That is the starting material for corpus-based instruments like the ones in my
[improvisation software](/work/improvisation-software/). It is designed to handle a
corpus of ten thousand slices or more, and it also runs on its own from the command line.

## Status

The pipeline back end and SampleBrain exist. The pipeline composer interface is in
progress. I will write more here when there is something to try.

<!-- TODO(james): confirm this is the right level of detail to publish, and add a screenshot of the pipeline composer when it is presentable. -->
