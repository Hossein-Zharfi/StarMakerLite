# StarMakerLite - Your Online Singing Studio

A free, browser-based singing and audio playground. Sing, record, transform your voice, test your vocal range, practice pitch and play singing challenges - all without installing anything or uploading your audio.

Built with Next.js 16, TypeScript, Tailwind CSS 4 and shadcn/ui. Every tool runs **100% locally in the browser** using the Web Audio API - recordings never leave your device.

Live at [StarMakerLite.com](https://starmakerlite.com).

## Tools

| Tool | What it does |
| --- | --- |
| **Voice Recorder** | Record with a live waveform, pause/resume, replay and download. |
| **Voice Changer** | Record or import audio and apply 8 studio effects (echo, reverb, robot, chipmunk, deep voice, radio, megaphone) with adjustable intensity. Exports WAV. |
| **Vocal Range Test** | Guided low/high note detection with real pitch tracking, approximate range classification, and a downloadable/shareable result card. |
| **Pitch Detector** | Real-time note name, frequency (Hz), signal clarity and a cents tuning meter with a target-note mode and reference tones. |
| **Karaoke Studio** | Play any backing track you own - or an original, in-browser generated demo track (Am-F-C-G loop) - with mic monitoring and a full performance recorder (vocals + track mixed). |
| **Singing Challenge** | A pitch-matching game with transparent scoring: match reference tones within 1.5 semitones for at least 40% of each sing window. Score = matched/total notes. |

## Privacy by design

- Microphone permission is requested only after an explicit user action.
- All recording, effects, pitch analysis and playback run locally with the Web Audio API / MediaRecorder API. No uploads, no accounts, no tracking of recordings.
- Only audio you have the rights to may be imported. The bundled demo track is an original StarMakerLite composition.

## Tech notes

- **Pitch detection**: normalized autocorrelation with silence gating, octave-error reduction and parabolic interpolation (`src/lib/audio/pitch.ts`).
- **Effects**: rendered in an `OfflineAudioContext` (delay feedback, convolution reverb with generated impulse, ring modulation, waveshaper distortion, playback-rate pitch shifting) followed by a safety limiter (`src/lib/audio/effects.ts`).
- **Export**: 16-bit PCM WAV encoding for maximum compatibility; native WebM/Opus for raw recordings (`src/lib/audio/wav.ts`).
- **Scores & ranges are approximate**, entertainment-oriented feedback - not professional vocal assessment.

## Getting started

```bash
bun install
bun run dev        # http://localhost:3000
bun run lint       # ESLint
```

## License

All rights reserved. The code is provided as-is for personal and educational use.
