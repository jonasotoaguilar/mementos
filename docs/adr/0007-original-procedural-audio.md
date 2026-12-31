---
title: 0007 Optional background music is an original procedural WebAudio loop
owner: mementos
sources: [apps/web/src/audio.ts, apps/web/src/App.tsx, apps/web/src/components/shell.tsx]
verified: 0000000
status: accepted
---
## Context
The optional audio workstream requires bundled, licence-safe background music with a floating toggle and `M` keybinding, default off, paused while the tab is hidden, and no remote audio requests. Copying Persona 5 assets/music is forbidden.

## Decision
Implement `ProceduralMusic` in `apps/web/src/audio.ts`: an original 8-bar minor groove synthesized at runtime with WebAudio oscillators and generated noise (no samples, no bundled or remote files). Default off, persisted in `localStorage` (`mementos:audio`), toggled by the floating 48px button (`aria-pressed`) or plain `M` outside editable fields, paused via `visibilitychange` when hidden, and disabled motion/UI is unaffected. Licence record: original work authored for this repository (no third-party audio).

## Alternatives considered
- Bundled CC0/CC-BY track: larger assets, attribution bookkeeping, and download-time reviews; can be added later behind the same toggle if users prefer produced music.
- Streaming/CDN audio: violates no-remote-audio and offline goals.

## Consequences
Good: zero binary assets, no licence risk, tiny bundle, works offline. Bad: synth loop is simpler than a produced track; volume control is minimal (fixed per-pref gain).
