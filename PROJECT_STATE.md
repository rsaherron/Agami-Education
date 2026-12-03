# Project State — Agami Education (itch.io)

Last updated: Completed full rebrand to **Agami Spelling Bee** (retired the legacy prototype subtitle), added 3-consecutive-strikes random re-queue with cumulative error/retry reporting, wired lightweight inline SVG bee & honeycomb decorations (`beeDecorations.ts`), and added itch.io `butler` auto-publishing (`scripts/publish-itch.mjs`).

## 1. Project Overview & Core Constraints

- **Goal:** Build and publish a modular suite of lightweight, child-friendly HTML5 educational applets on itch.io under **Agami Education** (starting with **Agami Spelling Bee**).
- **Architecture:** npm workspaces monorepo (`apps/*`) with zero runtime dependencies. Curriculum logic (`src/curriculum/`), audio/speech services (`src/audio/`), and persistence (`src/storage/`) remain strictly decoupled from rendering/UI (`src/ui/`). Shared `packages/` will be extracted once Applet #2 is started.
- **Minimal Footprint:** Pure HTML/CSS/SVG UI, inline SVGs, and procedural Web Audio API sound effects instead of heavy frameworks or raster/audio assets (~24 KB zipped per applet).
- **itch.io Compatibility:** Each applet uses `base: './'` in `vite.config.ts`, and `scripts/package-itch.mjs` verifies zero root-absolute URLs in `apps/<app>/dist/index.html` and bundles `release/<app>-itch.zip`.

---

## 2. Current Directory Structure

```text
Agami-Education/
├── package.json                                  # npm workspaces root + dev/build/test/pack scripts
├── tsconfig.base.json                            # Shared strict TypeScript compiler options
├── PROJECT_STATE.md                              # Living architecture, schema, and roadmap state
├── README.md                                     # Project overview, commands, and deployment guide
├── scripts/
│   ├── package-itch.mjs                          # Verifies apps/<app>/dist/ and zips release/<app>-itch.zip
│   └── publish-itch.mjs                          # Automated itch.io butler push script (with --dry-run)
└── apps/
    └── spelling-bee/
        ├── index.html                            # Entry HTML shell ("Agami Spelling Bee")
        ├── itch.config.json                      # itch.io publishing target metadata
        ├── package.json                          # @agami/spelling-bee workspace scripts
        ├── tsconfig.json                         # Extends ../../tsconfig.base.json
        ├── vite.config.ts                        # Relative base ('./') for itch.io iframe hosting
        └── src/
            ├── main.ts                           # App wiring (engine, sound, speech, storage, view, teacher overlay)
            ├── audio/
            │   ├── soundEffects.ts               # Procedural Web Audio API sound effects
            │   ├── speechService.ts              # Web Speech API voice ranking, settings, word/sentence narration
            │   └── speechService.test.ts         # Unit tests for voice selection & SpeechService
            ├── curriculum/
            │   ├── wordList.ts                   # WordEntry model, DifficultyTier, STARTER_WORDS (104 words)
            │   ├── wordManager.ts                # Teacher word CRUD, difficulty filter, JSON import/export
            │   ├── wordManager.test.ts           # Unit tests for WordManager
            │   ├── spellingEngine.ts             # Framework-agnostic spelling state machine, 3-strike re-queue & WordResult tracking
            │   └── spellingEngine.test.ts        # Unit tests for SpellingEngine, 3-strike retries & round results
            ├── storage/
            │   ├── persistenceStore.ts           # IndexedDB save-state manager + iframe-safe memory fallback
            │   └── persistenceStore.test.ts      # Unit tests for PersistenceStore
            └── ui/
                ├── beeDecorations.ts             # Lightweight inline SVG bee & honeycomb UI accents
                ├── spellingView.ts               # Pure HTML/CSS/SVG game view, 3-strike indicator & performance report
                ├── styles.css                    # Responsive child-friendly theme, animations & Teacher Studio modal styles
                └── teacherOverlay.ts             # Mobile-friendly Teacher Studio (~ or ⚙️) with backdrop/Esc close
```

---

## 3. Data & Storage Schemas

### `WordEntry` (`apps/spelling-bee/src/curriculum/wordList.ts`)
```ts
export type DifficultyTier = 'easy' | 'medium' | 'hard';

export interface WordEntry {
  id: string;
  word: string;
  hint: string;
  sentence: string;
  difficulty: DifficultyTier;
  emoji: string;
  iconId?: string;
}
```

### `WordResult` (`apps/spelling-bee/src/curriculum/spellingEngine.ts`)
```ts
export interface WordResult {
  entry: WordEntry;
  mistakes: number;  // cumulative mistakes across all attempts of this word
  failures: number;  // number of 3-consecutive-strike re-queues
  skipped: boolean;
}
```

### `SpeechSettings` (`apps/spelling-bee/src/audio/speechService.ts`)
```ts
export interface SpeechSettings {
  lang: string;            // default: 'en-US'
  rate: number;            // default: 0.82 (clamped 0.5–1.4)
  pitch: number;           // default: 1.08 (clamped 0.7–1.5)
  volume: number;          // default: 1.0 (clamped 0–1)
  voiceURI: string | null; // null = auto-rank best native voice
}
```

### `IndexedDB` Schema (`apps/spelling-bee/src/storage/persistenceStore.ts`)
- **Database Name:** `agami-spelling-bee-db` (Version `1`)
- **Object Store `wordLists`** (`keyPath: 'id'`):
  - Key `'active'`: `{ id: 'active', words: WordEntry[], difficultyFilter: DifficultyFilter, updatedAt: string }`
- **Object Store `settings`** (`keyPath: 'id'`):
  - Key `'app'`: `{ id: 'app', speech: SpeechSettings, muted: boolean, updatedAt: string }`
- **Fallback:** If `indexedDB` is unavailable or blocked by third-party `<iframe>` storage restrictions (`SecurityError`), `PersistenceStore` falls back to `'memory-fallback'` without throwing.

---

## 4. Milestone Progress

- [x] **Local Git Baseline:** Initialized `main` branch and committed baseline prototype.
- [x] **Milestone 1 — Upgrade Word Audio (Web Speech API):**
  - Added `speechService.ts` with native voice ranking (`rankVoices`, `selectBestVoice`), `voiceschanged` handling, child-friendly defaults (`rate: 0.82`, `pitch: 1.08`), `speakWord`, `speakSentence`, and `speakWordAndSentence`.
  - Extended `WordEntry` and `STARTER_WORDS` with `id`, `difficulty`, `sentence`, and `iconId`.
  - Wired **Hear Word** (`Space`) and **Hear Sentence** (`Shift+Space`) buttons plus voice/rate/pitch controls in `TeacherOverlay` (`~`).
- [x] **Milestone 2 — Build Teacher Word-Management Interface:**
  - Added `wordManager.ts` (decoupled CRUD, difficulty tier filtering, JSON import/export) and `SpellingEngine.setWords()`.
  - Built `teacherOverlay.ts` (accessible via `~` or header `⚙️` button), featuring **Words & Tiers** and **Audio & Debug** tabs, sentence editing, and JSON backup/restore.
- [x] **Milestone 3 — Implement Persistent Storage (IndexedDB):**
  - Added `persistenceStore.ts` (`agami-spelling-bee-db` v1 with `wordLists` and `settings` stores) and wired automatic load/save on startup and mutations in `main.ts`, with graceful `memory-fallback` for restricted iframes.
  - Added `IndexedDB` / `Session Only` status badge in `TeacherOverlay`.
- [x] **Milestone 4 — Child-Friendly HTML/CSS/SVG UI & Celebrations:**
  - Replaced Phaser 3 with `spellingView.ts` and `styles.css` (responsive desktop/tablet/mobile layout, high-contrast typography, on-screen `⌫` backspace button, inline SVG star-burst confetti & victory trophy, reduced-motion support).
- [x] **Word Visual Cues:**
  - Uses lightweight native emoji cues per word (`WordEntry.emoji`) rendered cleanly in HTML/CSS for a consistent visual style.
- [ ] **GitHub Remote Sync (In progress):**
  - `origin` remote configured (`https://github.com/rsaherron/Agami-Education.git`); awaiting user credential sign-in for `git push -u origin main`.

---

## 5. Roadmap & Backlog

### Pre-Launch & v1 Polish (Spelling Bee)
- [x] **Rename IndexedDB Database Before v1 Launch:** Renamed `DB_NAME` in `apps/spelling-bee/src/storage/persistenceStore.ts` to `agami-spelling-bee-db` so separate itch.io applets sharing the `html-classic.itch.zone` origin never collide.
- [x] **Improve Mobile Compatibility ([#1](https://github.com/rsaherron/Agami-Education/issues/1)):**
  - Refactored Teacher Studio (`teacherOverlay.ts` / `styles.css`) with larger touch targets, zoom-safe `16px` inputs, and responsive phone layout.
  - Added dimmed backdrop (`#teacher-overlay-backdrop`) supporting tap/click-outside dismissal and `Escape` key close.
- [x] **End-of-Round Performance Report:** Added per-word `WordResult` tracking in `SpellingEngine` and rendered an accuracy KPI grid, progress bar, per-word cumulative error & retry counts for missed words, and a celebratory grid of first-try perfect words in `SpellingView`.
- [x] **3-Consecutive-Strikes Retry Mechanic:** Added `MAX_CONSECUTIVE_STRIKES = 3` in `SpellingEngine` with random re-queue placement (never immediately back-to-back when other words remain), cumulative error/failure tracking conserving `sum(roundResults.mistakes) === totalMistakes`, a kid-friendly 3-strike pip indicator, encouraging failure transition in `SpellingView`, and `strikes`/`word-failed` debug telemetry in `TeacherOverlay`.
- [x] **Spelling Bee Rebrand & Inline SVG Bee Decorations:** Unified branding to **Agami Spelling Bee** across UI, HTML, and docs (removing all legacy prototype subtitle references); added lightweight inline SVG bee & honeycomb accents (`beeDecorations.ts`: header academic bee, subtle low-opacity card corner honeycombs, and celebratory round-complete bee medallion) while keeping the itch.io zip ultra-light.
- [x] **Refresh `package-lock.json`:** Regenerated the lockfile (`npm install --package-lock-only --offline`), removing the stale `phaser` entry and registering `@agami/spelling-bee` workspace links.

### Architecture & Monorepo Transition (`Agami-Education`)
- [x] **Convert Repository to npm Workspaces Monorepo:**
  - Moved the spelling applet into `apps/spelling-bee/`, retired `spelling-hello-world` naming, added `tsconfig.base.json`, and output `release/spelling-bee-itch.zip`.
  - Parameterized `scripts/package-itch.mjs` to verify and bundle a single applet or all applets (`--all`).
  - Defer extracting shared libraries (`packages/audio`, `packages/storage`, `packages/ui`) until Applet #2 is started so shared abstractions match real cross-applet needs.
- [ ] **Add Cross-Applet Discovery Link:** Add a subtle **"More Agami Education tools ↗"** link inside the Teacher Studio pointing to the itch.io creator profile/collection (visible to teachers/parents without distracting students).

### itch.io Publishing, Branding & Hub
- [ ] **Create a Real itch.io Project Page ([#3](https://github.com/rsaherron/Agami-Education/issues/3)):** *(Human-guided creative & page setup)*
  - Rename the itch.io project from the prototype title to the production title (e.g., **Agami Spelling Bee**).
  - Create applet-specific branding assets (cover art, banner, icon) extending the existing **Agami Games** brand logo, and capture clean in-app screenshots.
  - Write the storefront description, educational tags, and viewport settings; publish each applet as its own standalone itch.io project for discoverability.
- [ ] **Set Up itch.io Hub:** Configure the itch.io Creator Profile and an **Agami Education** Collection to serve as the native hub linking all applets (with an optional static `apps/hub/` portal on GitHub Pages or a custom domain later if desired).

### Documentation & Developer Onboarding
- [x] **Update Documentation ([#5](https://github.com/rsaherron/Agami-Education/issues/5)):** Updated `README.md` and `PROJECT_STATE.md` with the post-Milestone 4 monorepo structure, schemas, mobile/report features, and roadmap.
- [ ] **Tech Stack & Build Architecture Guide:** Add a dedicated developer guide (if desired as a separate doc) covering TypeScript, Node/npm, Vite, Vitest, and itch.io static hosting end-to-end.
