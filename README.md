# Agami Education

> **Lightweight, child-friendly HTML5 educational applets by Agami Games** — designed for instant loading in web browsers and `<iframe>` portals like itch.io.

**Agami Education** is an npm workspaces monorepo of modular, standalone educational applets built with zero runtime dependencies and shared core libraries (`packages/audio`, `packages/storage`). Each applet is built and published as its own focused itch.io HTML5 project.

---

## Current Applets

### 1. Agami Spelling Bee (`apps/spelling-bee`)
- **104 Curated Default Words + Randomized Rounds:** Sight words, color/number words, and contractions with kid-friendly hints, example sentences, difficulty tiers (`easy`, `medium`, `hard`), and emoji cues.
- **Upgraded Web Speech API Audio & Procedural SFX:** Automatic native voice ranking (`rate: 0.82`, `pitch: 1.08`), **Hear Word** (`Space`) and **Hear Sentence** (`Shift+Space`), plus Web Audio pentatonic chimes.
- **3-Consecutive-Strikes & Performance Report:** Encourages retries later in the round and summarizes accuracy, first-try perfect words, and cumulative errors.
- **Mobile-Friendly Teacher Studio (`~` or `⚙️`):** A–Z word toggling, custom word CRUD, difficulty filters, JSON import/export, voice tuning, and iframe-safe IndexedDB persistence (`agami-spelling-bee-db`).

### 2. Agami Math Machine (`apps/math-machine`)
- **Friendly Blocky Robot Companion:** Prominent inline SVG robot companion (`robotDecorations.ts`) with mood-reactive LED eyes/antenna (`idle`, `typing`, `happy`, `oops`) and matching `1024×1024` branding art (`apps/math-machine/branding/mascots/`).
- **Composable Equation Toggles (Main Quick-Bar + Teacher Studio):**
  - **Operations (`+`, `−`, `×`, `÷`):** Mix any combination or focus on a single operation.
  - **Missing Equation Parts:** Toggle Missing Result (`3 + 4 = ?`), Missing Number (`? + 4 = 7`), and Missing Sign (`3 ? 4 = 7`) independently.
  - **Max Number Ceiling:** Bound every number in the equation (including products) to `≤ 10`, `≤ 20`, `≤ 50`, `≤ 100`, or `≤ 1,000`.
  - **Equation Orientation (`Mixed` / `Horizontal` / `Vertical`):** Defaults to a balanced mix of horizontal equations, vertical stacked equations (`+`, `−`, `×`), and vertical division-house equations (`÷`).
  - **Allow Negative Numbers (`±`):** Optional negative integer toggle within `[-cap, +cap]`.
  - **Classroom Lock:** Lock main-screen quick controls from Teacher Studio (`~` or `⚙️`) and configure round length (`5`, `10`, `15`, `20`, `30`).
- **Whole-Answer Choice Tiles + Keyboard Entry:** Clickable answer/operator tiles paired with physical keyboard typing (`0–9`, `-`, `+`, `*`/`x`, `/`, `Backspace`, `Enter`, `Space` to hear the equation spoken aloud).
- **Mathematical Truth Validation:** Accepts any mathematically valid answer (e.g., `+` or `×` for `2 ? 2 = 4`), guarantees exact integer division with zero remainders, and ensures distractors evaluate to `false`.
- **3-Consecutive-Strikes, Performance Report & Persistence:** Non-adjacent random re-queue on 3 strikes, full End-of-Round Performance Report, and iframe-safe IndexedDB storage (`agami-math-machine-db`).

---

## Monorepo Architecture

```text
Agami-Education/
├── package.json                        # npm workspaces root (packages/*, apps/*) + build/test/pack scripts
├── tsconfig.base.json                  # Shared strict TypeScript config + @agami/* paths
├── vitest.config.ts                    # Shared Vitest resolve.alias for @agami/*
├── scripts/
│   ├── package-itch.mjs                # Verifies relative paths & zips release/<app>-itch.zip
│   └── publish-itch.mjs                # Automated itch.io butler push (supports --dry-run)
├── PROJECT_STATE.md                    # Living architecture, schemas, and roadmap
├── packages/
│   ├── audio/                          # @agami/audio: procedural Web Audio SFX + Web Speech API service
│   └── storage/                        # @agami/storage: iframe-safe IndexedDB client + memory fallback
└── apps/
    ├── spelling-bee/                   # @agami/spelling-bee
    └── math-machine/                   # @agami/math-machine
```

---

## Getting Started

### Prerequisites

- Node.js & npm (or use the project's portable `.tools/node` on Windows PowerShell via `npm.cmd`).

### Commands

```powershell
# Start local dev servers
npm run dev                  # Spelling Bee
npm run dev:math-machine     # Math Machine

# Run unit tests across all packages and apps (Vitest — 49 tests)
npm test

# Type-check and build all workspace packages and applets
npm run build
npm run build:spelling-bee
npm run build:math-machine

# Verify relative paths and create itch.io release zips
npm run pack:itch            # release/spelling-bee-itch.zip
npm run pack:itch:math-machine  # release/math-machine-itch.zip
npm run pack:itch:all        # All apps in apps/*

# Preview itch.io butler publish without uploading
npm run publish:itch:dry
npm run publish:itch:math-machine:dry

# Build, package, and push to itch.io via butler
npm run publish:itch
npm run publish:itch:math-machine
```

> **Windows PowerShell (portable Node):** If Node is not on your global `PATH`, run:
> ```powershell
> $env:PATH = "$PWD\.tools\node;$env:PATH"; npm.cmd test
> ```

---

## Deploying to itch.io

Each applet in `apps/` is deployed as its **own standalone itch.io project** for better searchability, tagging, and classroom-friendly direct links, unified through an **Agami Education** Creator Profile & Collection:

1. Run `npm run pack:itch:all`.
2. Upload `release/spelling-bee-itch.zip` and `release/math-machine-itch.zip` to their respective itch.io HTML5 projects.
3. Enable **"This file will be played in the browser"** and configure a responsive/fullscreen-friendly viewport.

---

## Roadmap

See [PROJECT_STATE.md](PROJECT_STATE.md) for the full living checklist, including the upcoming **Telling Time** applet (Three Blind Mice + clock/gear theme) and **Spelling Bee** mascot character pass.

---

## License

This project is licensed under the [MIT License](LICENSE).

© 2026 **Agami Games** — *Agami Education*
