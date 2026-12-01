# Agami Education

> **Lightweight, child-friendly HTML5 educational games by Agami Games** — designed for instant loading in web browsers and `<iframe>` portals like itch.io.

**Agami Education** is a growing suite of modular educational applets across school subjects. It launches with **Spelling Quest**, an interactive spelling bee app, and is architected so future subject games (math, reading, science, and more) can share the same lightweight, decoupled core.

---

## Current Applet: Spelling Quest

### Key Features

- **104 Curated Default Words + Randomized Rounds**
  - Includes common sight words, color/number words, and contractions (`doesn't`, `don't`) with kid-friendly hints, example sentences, difficulty tiers (`easy`, `medium`, `hard`), and emoji cues.
  - Words are shuffled via Fisher-Yates at the start of every round and on **Play Again**.
- **Upgraded Web Speech API Audio**
  - Automatically ranks and selects high-quality native system voices (`window.speechSynthesis.getVoices()`) with child-friendly pacing (`rate: 0.82`, `pitch: 1.08`).
  - Supports **Hear Word** (`Space`) and **Hear Sentence** (`Shift+Space`).
- **Procedural Web Audio Sound Effects**
  - Zero external audio files—uses the Web Audio API for pentatonic letter chimes, gentle error cues, and word/round completion fanfares.
- **Child-Friendly HTML/CSS/SVG UI**
  - High-contrast, responsive layout for desktop and tablet viewports.
  - Supports physical keyboards (`A–Z`, `'`, `Backspace`, `Space`, `Shift+Space`, `Enter`) as well as touch/mouse letter tiles and an on-screen `⌫` Backspace button.
  - Per-letter SVG star-burst fireworks as each letter pops into place, subtle red card flash on mistakes, and a victory trophy screen (with `prefers-reduced-motion` support).
- **Teacher Studio (`~` or `⚙️`)**
  - Alphabetically sorted (`A–Z`) word list with per-word enable/disable checkboxes and a **Toggle All** button for targeted practice sets.
  - Add, edit, or remove custom words, hints, sentences, emojis, and difficulty tiers.
  - **Export JSON** / **Import JSON** backup and **Reset Starter** restore.
  - Live voice selector, speech rate/pitch sliders, and playtest controls.
- **Iframe-Safe IndexedDB Persistence**
  - Automatically saves custom word lists, enabled/disabled states, difficulty filters, speech preferences, and mute state in `IndexedDB` (`spelling-hello-world-db`), falling back gracefully to session memory if third-party iframe storage is restricted.
- **Ultra-Light Footprint for itch.io**
  - Built with TypeScript, Vite, and vanilla HTML/CSS/SVG—total zipped itch.io release is **~22.8 KB** (3 files).

---

## Architecture

Educational logic, audio, and storage are strictly decoupled from the UI layer:

```text
spelling-hello-world/
├── index.html                  # App shell
├── vite.config.ts              # Relative base ('./') for itch.io iframe hosting
├── scripts/
│   └── package-itch.mjs        # Verifies relative paths & builds release zip
├── PROJECT_STATE.md            # Living schema & milestone notes
└── src/
    ├── main.ts                 # Bootstrap & wiring
    ├── audio/
    │   ├── soundEffects.ts     # Procedural Web Audio API SFX
    │   └── speechService.ts    # Web Speech API voice ranking & sentence narration
    ├── curriculum/
    │   ├── wordList.ts         # WordEntry model & 104 starter words
    │   ├── wordManager.ts      # Teacher CRUD, A-Z toggling, tier filter, JSON I/O
    │   └── spellingEngine.ts   # Framework-agnostic spelling state machine
    ├── storage/
    │   └── persistenceStore.ts # IndexedDB save-state manager + memory fallback
    └── ui/
        ├── spellingView.ts     # Responsive HTML/CSS/SVG game view
        ├── styles.css          # Theme, layout & keyframe animations
        └── teacherOverlay.ts   # Teacher Studio (~ or ⚙️)
```

---

## Getting Started

### Prerequisites

- Node.js & npm (or use the project's portable `.tools/node` on Windows PowerShell via `npm.cmd`).

### Commands

```powershell
# Start local dev server
npm run dev

# Run unit tests (Vitest — 24 tests)
npm test

# Type-check and build production bundle into dist/
npm run build

# Verify relative paths and create release/spelling-hello-world-itch.zip
npm run pack:itch
```

> **Windows PowerShell (portable Node):** If Node is not on your global `PATH`, run:
> ```powershell
> $env:PATH = "$PWD\.tools\node;$env:PATH"; npm.cmd run dev
> ```

---

## Deploying to itch.io

1. Run `npm run pack:itch`.
2. Upload `release/spelling-hello-world-itch.zip` to your itch.io HTML5 project.
3. Enable **"This file will be played in the browser"** and set a responsive/fullscreen-friendly viewport.

---

## Roadmap

- **Spelling Quest:** Complete & packaged for itch.io.
- **Future Agami Education Applets:** Additional lightweight subject modules (math facts, phonics/reading, science vocabulary) sharing the same modular architecture and Teacher Studio persistence model.

---

## License

This project is licensed under the [MIT License](LICENSE).

© 2026 **Agami Games** — *Agami Education*
