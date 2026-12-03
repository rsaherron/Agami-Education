# Agami Education

> **Lightweight, child-friendly HTML5 educational applets by Agami Games** — designed for instant loading in web browsers and `<iframe>` portals like itch.io.

**Agami Education** is a monorepo of modular, standalone educational applets across school subjects. It launches with **Agami Spelling Bee** under `apps/spelling-bee/`, with each applet built and published as its own focused itch.io project while sharing tooling and future core libraries across the workspace.

---

## Current Applet: Agami Spelling Bee (`apps/spelling-bee`)

### Key Features

- **104 Curated Default Words + Randomized Rounds**
  - Includes common sight words, color/number words, and contractions (`doesn't`, `don't`) with kid-friendly hints, example sentences, difficulty tiers (`easy`, `medium`, `hard`), and emoji cues.
  - Words are shuffled via Fisher-Yates at the start of every round and on **Play Again**.
- **Upgraded Web Speech API Audio**
  - Automatically ranks and selects high-quality native system voices (`window.speechSynthesis.getVoices()`) with child-friendly pacing (`rate: 0.82`, `pitch: 1.08`).
  - Supports **Hear Word** (`Space`) and **Hear Sentence** (`Shift+Space`).
- **Procedural Web Audio Sound Effects**
  - Zero external audio files—uses the Web Audio API for pentatonic letter chimes, gentle error cues, and word/round completion fanfares.
- **Child-Friendly HTML/CSS/SVG UI & Bee Decorations**
  - High-contrast, responsive layout for desktop, tablet, and phone viewports with lightweight inline SVG bee-themed accents (`beeDecorations.ts`: academic bee header icon, subtle low-opacity card honeycomb corners, and celebratory round-complete bee medallion).
  - Supports physical keyboards (`A–Z`, `'`, `Backspace`, `Space`, `Shift+Space`, `Enter`) as well as touch/mouse letter tiles and an on-screen `⌫` Backspace button.
  - Per-letter SVG star-burst fireworks as each letter pops into place, subtle red card flash on mistakes, and `prefers-reduced-motion` support.
- **3-Consecutive-Strikes Retry Mechanic**
  - A kid-friendly 3-strike indicator on the active word card tracks consecutive wrong letters (and resets back to 0 as soon as a correct letter is typed).
  - After 3 consecutive mistakes on a word, the game shows an encouraging retry message, briefly highlights the card, and randomly re-queues the word later in the round (never immediately back-to-back when other words remain).
- **End-of-Round Performance Report**
  - Displays a summary of accuracy percentage, first-try perfect words, total errors, and score with a visual progress bar.
  - Lists words that needed practice alongside cumulative per-word error counts and retry counts (e.g., `3 errors • 1 retry`), plus a celebratory grid of words spelled perfectly on the first try.
- **Mobile-Friendly Teacher Studio (`~` or `⚙️`)**
  - Responsive modal with tap-outside backdrop dismissal and `Esc` keyboard close, enlarged touch targets, and zoom-safe inputs on mobile phones.
  - Alphabetically sorted (`A–Z`) word list with per-word enable/disable checkboxes and a **Toggle All** button for targeted practice sets.
  - Add, edit, or remove custom words, hints, sentences, emojis, and difficulty tiers.
  - **Export JSON** / **Import JSON** backup and **Reset Starter** restore.
  - Live voice selector, speech rate/pitch sliders, and playtest controls.
- **Iframe-Safe IndexedDB Persistence**
  - Automatically saves custom word lists, enabled/disabled states, difficulty filters, speech preferences, and mute state in `IndexedDB` (`agami-spelling-bee-db`), falling back gracefully to session memory if third-party iframe storage is restricted.
- **Ultra-Light Footprint for itch.io**
  - Built with TypeScript, Vite, and vanilla HTML/CSS/SVG with zero runtime dependencies.

---

## Monorepo Architecture

```text
Agami-Education/
├── package.json                        # npm workspaces root + build/test/pack scripts
├── tsconfig.base.json                  # Shared strict TypeScript config
├── scripts/
│   ├── package-itch.mjs                # Verifies relative paths & zips release/<app>-itch.zip
│   └── publish-itch.mjs                # Automated itch.io butler push (supports --dry-run)
├── PROJECT_STATE.md                    # Living architecture, schemas, and roadmap
└── apps/
    └── spelling-bee/
        ├── index.html                  # App shell ("Agami Spelling Bee")
        ├── itch.config.json            # itch.io publishing target config
        ├── package.json                # @agami/spelling-bee workspace scripts
        ├── tsconfig.json               # Extends ../../tsconfig.base.json
        ├── vite.config.ts              # Relative base ('./') for itch.io iframe hosting
        └── src/
            ├── main.ts                 # Bootstrap & wiring
            ├── audio/
            │   ├── soundEffects.ts     # Procedural Web Audio API SFX
            │   └── speechService.ts    # Web Speech API voice ranking & sentence narration
            ├── curriculum/
            │   ├── wordList.ts         # WordEntry model & 104 starter words
            │   ├── wordManager.ts      # Teacher CRUD, A-Z toggling, tier filter, JSON I/O
            │   └── spellingEngine.ts   # Framework-agnostic state machine + 3-strike re-queue & WordResult tracking
            ├── storage/
            │   └── persistenceStore.ts # IndexedDB ('agami-spelling-bee-db') + memory fallback
            └── ui/
                ├── beeDecorations.ts   # Lightweight inline SVG bee & honeycomb UI accents
                ├── spellingView.ts     # Game view, 3-strike indicator & End-of-Round Performance Report
                ├── styles.css          # Responsive theme, animations & Teacher Studio modal styles
                └── teacherOverlay.ts   # Teacher Studio (~ or ⚙️)
```

---

## Getting Started

### Prerequisites

- Node.js & npm (or use the project's portable `.tools/node` on Windows PowerShell via `npm.cmd`).

### Commands

```powershell
# Start local dev server (Spelling Bee)
npm run dev

# Run unit tests across the workspace (Vitest — 31 tests)
npm test

# Type-check and build all workspace applets
npm run build

# Verify relative paths and create release/spelling-bee-itch.zip
npm run pack:itch

# Build and package all apps in apps/*
npm run pack:itch:all

# Preview itch.io butler publish without uploading
npm run publish:itch:dry

# Build, package, and push to itch.io via butler
npm run publish:itch
```

> **Windows PowerShell (portable Node):** If Node is not on your global `PATH`, run:
> ```powershell
> $env:PATH = "$PWD\.tools\node;$env:PATH"; npm.cmd run dev
> ```

---

## Deploying to itch.io

Each applet in `apps/` is deployed as its **own standalone itch.io project** for better searchability, tagging, and classroom-friendly direct links, unified through an **Agami Education** Creator Profile & Collection:

1. Run `npm run pack:itch`.
2. Upload `release/spelling-bee-itch.zip` to the **Agami Spelling Bee** itch.io HTML5 project.
3. Enable **"This file will be played in the browser"** and configure a responsive/fullscreen-friendly viewport.

---

## Roadmap

See [PROJECT_STATE.md](PROJECT_STATE.md#L108) for the full living checklist, including upcoming **Agami Education** applets (math facts, phonics/reading, science vocabulary) and shared `packages/` extraction.

---

## License

This project is licensed under the [MIT License](LICENSE).

© 2026 **Agami Games** — *Agami Education*
