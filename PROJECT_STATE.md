# Project State — Agami Education (itch.io)

Last updated: Extracted shared `@agami/audio` and `@agami/storage` packages into `packages/*` with symlink-free TypeScript/Vite/Vitest resolution, and shipped Applet #2 **Agami Math Machine** (`apps/math-machine`) featuring a reactive **Blocky Robot** companion, composable equation toggles, whole-answer choice tiles + keyboard entry, 3-consecutive-strikes random re-queue, End-of-Round Performance Report, Teacher Studio (`~` / `⚙️`), `agami-math-machine-db` IndexedDB persistence, and `1024×1024` branding mascot assets.

## 1. Project Overview & Core Constraints

- **Goal:** Build and publish a modular suite of lightweight, child-friendly HTML5 educational applets on itch.io under **Agami Education** (**Agami Spelling Bee** and **Agami Math Machine**).
- **Architecture:** npm workspaces monorepo (`packages/*` and `apps/*`) with zero runtime third-party dependencies. Shared `@agami/audio` and `@agami/storage` live in `packages/*`, resolved cleanly via `tsconfig.base.json` `paths` and Vite/Vitest `resolve.alias` (zero Windows directory symlinks required). Curriculum logic (`src/curriculum/`) and persistence (`src/storage/`) remain strictly decoupled from rendering/UI (`src/ui/`).
- **Minimal Footprint:** Pure HTML/CSS/SVG UI, inline SVGs, and procedural Web Audio API sound effects instead of heavy frameworks or raster/audio assets in `dist/` (~24–28 KB zipped per applet).
- **itch.io Compatibility:** Each applet uses `base: './'` in `vite.config.ts`, and `scripts/package-itch.mjs` verifies zero root-absolute URLs in `apps/<app>/dist/index.html` and bundles `release/<app>-itch.zip`.

---

## 2. Current Directory Structure

```text
Agami-Education/
├── package.json                                  # npm workspaces root (packages/*, apps/*) + dev/build/test/pack scripts
├── tsconfig.base.json                            # Shared strict TypeScript compiler options + @agami/* paths
├── vitest.config.ts                              # Shared Vitest resolve.alias for @agami/*
├── PROJECT_STATE.md                              # Living architecture, schema, and roadmap state
├── README.md                                     # Project overview, commands, and deployment guide
├── scripts/
│   ├── package-itch.mjs                          # Verifies apps/<app>/dist/ and zips release/<app>-itch.zip
│   └── publish-itch.mjs                          # Automated itch.io butler push script (with --dry-run)
├── packages/
│   ├── audio/
│   │   ├── package.json                          # @agami/audio
│   │   ├── tsconfig.json
│   │   └── src/
│   │       ├── index.ts
│   │       ├── soundEffects.ts                   # Procedural Web Audio API SFX (Spelling Bee + Math Machine)
│   │       ├── speechService.ts                  # Web Speech API voice ranking, settings & narration
│   │       └── speechService.test.ts             # Unit tests for voice selection & SpeechService
│   └── storage/
│       ├── package.json                          # @agami/storage
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts
│           ├── indexedDbClient.ts                # Iframe-safe IndexedDB wrapper + memory fallback
│           └── indexedDbClient.test.ts           # Unit tests for IndexedDbClient
└── apps/
    ├── spelling-bee/
    │   ├── index.html                            # Entry HTML shell ("Agami Spelling Bee")
    │   ├── itch.config.json                      # itch.io publishing target metadata
    │   ├── package.json                          # @agami/spelling-bee workspace scripts
    │   ├── tsconfig.json                         # Extends ../../tsconfig.base.json
    │   ├── vite.config.ts                        # Relative base ('./') + @agami/* aliases
    │   ├── branding/mascots/                     # 1024×1024 SVG + PNG storefront mascots
    │   └── src/
    │       ├── main.ts                           # App wiring (engine, @agami/audio, storage, view, overlay)
    │       ├── curriculum/
    │       │   ├── wordList.ts                   # WordEntry model, DifficultyTier, STARTER_WORDS (104 words)
    │       │   ├── wordManager.ts                # Teacher word CRUD, difficulty filter, JSON import/export
    │       │   ├── wordManager.test.ts           # Unit tests for WordManager
    │       │   ├── spellingEngine.ts             # Spelling state machine, 3-strike re-queue & WordResult tracking
    │       │   └── spellingEngine.test.ts        # Unit tests for SpellingEngine
    │       ├── storage/
    │       │   ├── persistenceStore.ts           # IndexedDB ('agami-spelling-bee-db') via @agami/storage
    │       │   └── persistenceStore.test.ts      # Unit tests for PersistenceStore
    │       └── ui/
    │           ├── beeDecorations.ts             # Inline SVG bee & honeycomb UI accents
    │           ├── spellingView.ts               # Game view, 3-strike indicator & performance report
    │           ├── styles.css                    # Responsive child-friendly theme & Teacher Studio styles
    │           └── teacherOverlay.ts             # Mobile-friendly Teacher Studio (~ or ⚙️)
    └── math-machine/
        ├── index.html                            # Entry HTML shell ("Agami Math Machine")
        ├── itch.config.json                      # itch.io publishing target metadata ('math-machine')
        ├── package.json                          # @agami/math-machine workspace scripts
        ├── tsconfig.json                         # Extends ../../tsconfig.base.json
        ├── vite.config.ts                        # Relative base ('./') + @agami/* aliases
        ├── branding/mascots/                     # 1024×1024 SVG + PNG blocky robot storefront mascots
        └── src/
            ├── main.ts                           # App wiring (config, engine, @agami/audio, storage, view, overlay)
            ├── curriculum/
            │   ├── mathTypes.ts                  # MathOperator, MissingSlotKind, MaxNumberCeiling, MathMachineConfig, EquationProblem
            │   ├── evaluateEquation.ts           # Mathematical truth validation (isEquationTrue), display & speech formatting
            │   ├── problemGenerator.ts           # Balanced equation generator + whole-answer choice tiles
            │   ├── problemGenerator.test.ts      # Unit tests for generator, ceilings, exact division & truth evaluation
            │   ├── mathConfigManager.ts          # Composable toggle manager, invariants & JSON preset I/O
            │   ├── mathConfigManager.test.ts     # Unit tests for MathConfigManager
            │   ├── mathEngine.ts                 # Framework-agnostic state machine, 3-strike re-queue & ProblemResult tracking
            │   └── mathEngine.test.ts            # Unit tests for MathEngine
            ├── storage/
            │   ├── persistenceStore.ts           # IndexedDB ('agami-math-machine-db') via @agami/storage
            │   └── persistenceStore.test.ts      # Unit tests for Math Machine PersistenceStore
            └── ui/
                ├── robotDecorations.ts           # Reactive blocky robot companion, circuit/gear accents & victory medallion
                ├── mathView.ts                   # Quick-control bar, robot stage, equation console, tiles & report
                ├── styles.css                    # Responsive dark-navy theme, animations & Teacher Studio styles
                └── teacherOverlay.ts             # Mobile-friendly Teacher Studio (~ or ⚙️)
```

---

## 3. Data & Storage Schemas

### Spelling Bee (`apps/spelling-bee`)
- **`WordEntry`** (`wordList.ts`): `{ id, word, hint, sentence, difficulty: 'easy' | 'medium' | 'hard', emoji, iconId?, enabled? }`
- **`RoundLength`** (`spellingEngine.ts`): `5 | 10 | 20 | 30 | 50 | 'all'` (default `10`), plus `allowedTiers: DifficultyTier[]` in `EngineSnapshot`
- **`WordResult`** (`spellingEngine.ts`): `{ entry: WordEntry, mistakes: number, failures: number, skipped: boolean }`
- **`SpeechSettings`** (`packages/audio/src/speechService.ts`): `{ lang: 'en-US', rate: 0.9, pitch: 1.04, volume: 1.0, voiceURI: string | null }` (auto-prefers natural `en-GB`/`en-AU` female voices with `rate: 0.96, pitch: 0.92` when uncustomized)
- **`IndexedDB`** (`agami-spelling-bee-db`, Version `1`): stores `wordLists` (`id: 'active'`, including `enabledTiers`) and `settings` (`id: 'app'`, including `roundLength`), with `memory-fallback` when third-party `<iframe>` storage is restricted.

### Math Machine (`apps/math-machine`)
- **`MathMachineConfig`** (`src/curriculum/mathTypes.ts`):
  ```ts
  export type MathOperator = '+' | '-' | '×' | '÷';
  export type MissingSlotKind = 'result' | 'number' | 'sign';
  export type MaxNumberCeiling = 10 | 20 | 50 | 100 | 1000;
  export type RoundLength = 5 | 10 | 15 | 20 | 30;
  export type OrientationMode = 'mixed' | 'horizontal' | 'vertical';

  export interface MathMachineConfig {
    operations: MathOperator[];
    missingSlots: MissingSlotKind[];
    maxCeiling: MaxNumberCeiling;
    allowNegatives: boolean;
    roundLength: RoundLength;
    orientationMode: OrientationMode;
    lockMainControls: boolean;
  }
  ```
- **`EquationProblem`** (`src/curriculum/mathTypes.ts`):
  ```ts
  export type MissingPosition = 'operandA' | 'operator' | 'operandB' | 'result';
  export type EquationOrientation = 'horizontal' | 'vertical';

  export interface EquationProblem {
    id: string;
    operandA: number;
    operator: MathOperator;
    operandB: number;
    result: number;
    missingPosition: MissingPosition;
    orientation: EquationOrientation;
  }
  ```
- **`ProblemResult`** (`src/curriculum/mathEngine.ts`):
  ```ts
  export interface ProblemResult {
    problem: EquationProblem;
    solvedValue: number | MathOperator | null;
    mistakes: number;
    failures: number;
    skipped: boolean;
  }
  ```
- **`IndexedDB`** (`agami-math-machine-db`, Version `1`):
  - Object Store `config` (`keyPath: 'id'`): key `'active'` → `{ id: 'active', config: MathMachineConfig, updatedAt: string }`
  - Object Store `settings` (`keyPath: 'id'`): key `'app'` → `{ id: 'app', speech: SpeechSettings, muted: boolean, updatedAt: string }`
  - Graceful `memory-fallback` via `@agami/storage` `IndexedDbClient`.

---

## 4. Milestone Progress

- [x] **Local Git Baseline:** Initialized `main` branch and committed baseline prototype.
- [x] **Milestone 1–4 & v1.1 Polish — Agami Spelling Bee (`apps/spelling-bee`):**
  - Web Speech API UK/AU female default voice ranking & narration (`@agami/audio`), auto-play word+sentence with first-gesture recovery, speaker-button mute bypass, Teacher Studio (`~` / `⚙️`) with live word search & per-word toggles, 300-word K–5 bank (`100 easy / 100 medium / 100 hard`), main-screen `[Easy] [Medium] [Hard]` toggles, configurable round length (`5..50, All`), animated mood-reactive Scholar Bee companion (`beeDecorations.ts`), 3-consecutive-strikes random re-queue, End-of-Round Performance Report with allowed categories, and iframe-safe `agami-spelling-bee-db` IndexedDB persistence.
  - Released `v1.1` on itch.io (`agamigames/agami-spelling-bee:html5`).
- [x] **Milestone 5 — Extract Shared Packages (`packages/audio`, `packages/storage`):**
  - Extracted `SoundEffects` + `SpeechService` into `@agami/audio` and `IndexedDbClient` into `@agami/storage` with symlink-free `tsconfig.base.json` paths and Vite/Vitest aliases.
- [x] **Milestone 6 — Applet #2: Agami Math Machine (`apps/math-machine`):**
  - Built composable toggles (Operations `+ − × ÷`, Missing Parts `Result / Number / Sign`, Max Ceiling `10..1000`, `± Negatives`, Equation Orientation `Mixed / Horizontal / Vertical`, Round Length `5..30`, and Teacher Lock) in both main quick-bar and Teacher Studio.
  - Implemented `isEquationTrue` mathematical truth evaluation (accepts any true answer on ambiguous puzzles; guarantees false distractors and exact integer division).
  - Built reactive **Friendly Blocky Robot** companion (`robotDecorations.ts`), horizontal, vertical stacked (`+`, `−`, `×`), and vertical division-house (`÷`) equation layouts with whole-answer choice tiles + physical keyboard entry, 3-strike re-queue, End-of-Round Performance Report, `agami-math-machine-db` persistence, and `1024×1024` branding SVGs/PNGs.
  - Released `math-machine-v1.0` on itch.io (`agamigames/math-machine:html5`).
- [x] **GitHub Remote Sync:**
  - Synced `main` and release tags with `origin` (`https://github.com/rsaherron/Agami-Education.git`).

---

## 5. Roadmap & Backlog

### Applet Polishing & Suite Enhancements
- [x] **Agami Spelling Bee — Mascot Character Pass:** Added expressive, animated mood-reactive Scholar Bee companion (`beeDecorations.ts`).
- [ ] **Add Cross-Applet Discovery Link:** Add a subtle **"More Agami Education tools ↗"** link inside Teacher Studio pointing to the itch.io creator profile/collection (visible to teachers/parents without distracting students).

### Upcoming Applets
- [ ] **Applet #3 — Telling Time (Three Blind Mice + Clock/Gear Theme):** Analog and digital clock reading & time-solving applet featuring the **Three Blind Mice** wearing sunglasses with a clockwork/gear theme.
- [ ] **Future Subjects:** Phonics/reading and science vocabulary applets.

### itch.io Publishing, Branding & Hub
- [ ] **Create itch.io Project Pages ([#3](https://github.com/rsaherron/Agami-Education/issues/3)):** *(Human-guided creative & page setup)*
  - Configure standalone itch.io HTML5 projects for **Agami Spelling Bee** and **Agami Math Machine**, upload cover art/mascots from `apps/*/branding/mascots/`, and link them via an **Agami Education** Collection.
