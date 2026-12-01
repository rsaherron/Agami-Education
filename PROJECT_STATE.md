# Project State — Spelling Hello World (itch.io)

Last updated: Milestone 5 complete (Lightweight inline SVG word imagery & procedural vector medallions).

## 1. Project Overview & Core Constraints

- **Goal:** Evolve the HTML5 Spelling Bee prototype into a polished, child-friendly educational web app hosted on itch.io.
- **Architecture:** Curriculum logic (`src/curriculum/`), audio/speech services (`src/audio/`), and persistence (planned `src/storage/`) remain strictly decoupled from rendering/UI.
- **Minimal Footprint:** Target a tiny web bundle using inline SVGs, CSS styling, and procedural Web Audio API sound effects instead of heavy raster images or audio assets. Milestone 4 will replace Phaser 3 (~1.5 MB) with a pure HTML/CSS/SVG UI (~30–40 KB).
- **itch.io Compatibility:** `vite.config.ts` uses `base: './'`, and `scripts/package-itch.mjs` verifies zero root-absolute URLs in `dist/index.html` and bundles `release/spelling-hello-world-itch.zip`.

---

## 2. Current Directory Structure

```text
spelling-hello-world/
├── index.html                          # Entry HTML shell
├── package.json                        # Scripts: dev, build, preview, test, pack:itch
├── tsconfig.json                       # Strict TypeScript config
├── vite.config.ts                      # Relative base ('./') for itch.io iframe hosting
├── PROJECT_STATE.md                    # Living architecture, schema, and milestone state
├── scripts/
│   └── package-itch.mjs                # Verifies dist/ and zips release/spelling-hello-world-itch.zip
└── src/
    ├── main.ts                         # App wiring (engine, sound, speech, scene, debug overlay)
    ├── audio/
    │   ├── soundEffects.ts             # Procedural Web Audio API sound effects
    │   ├── speechService.ts            # Web Speech API voice ranking, settings, word/sentence narration
    │   └── speechService.test.ts       # Unit tests for voice selection & SpeechService
    ├── curriculum/
    │   ├── wordList.ts                 # WordEntry model, DifficultyTier, STARTER_WORDS
    │   ├── wordManager.ts              # Teacher word CRUD, difficulty filter, JSON import/export
    │   ├── wordManager.test.ts         # Unit tests for WordManager
    │   ├── spellingEngine.ts           # Framework-agnostic spelling state machine
    │   └── spellingEngine.test.ts      # Unit tests for SpellingEngine
    ├── storage/
    │   ├── persistenceStore.ts         # IndexedDB save-state manager + iframe-safe memory fallback
    │   └── persistenceStore.test.ts    # Unit tests for PersistenceStore
    └── ui/
        ├── spellingView.ts             # Pure HTML/CSS/SVG game view (keyboard, tap, per-letter fireworks)
        ├── styles.css                  # Responsive child-friendly theme & keyframe animations
        ├── teacherOverlay.ts           # Teacher Studio (~ or ⚙️) with word CRUD, JSON backup, speech & debug controls
        ├── wordArtwork.ts              # Inline SVG illustrations & procedural vector medallions
        └── wordArtwork.test.ts         # Unit tests for inline SVG artwork resolution & fallback
```

---

## 3. Data & Storage Schemas

### `WordEntry` (`src/curriculum/wordList.ts`)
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

### `SpeechSettings` (`src/audio/speechService.ts`)
```ts
export interface SpeechSettings {
  lang: string;           // default: 'en-US'
  rate: number;           // default: 0.82 (clamped 0.5–1.4)
  pitch: number;          // default: 1.08 (clamped 0.7–1.5)
  volume: number;         // default: 1.0 (clamped 0–1)
  voiceURI: string | null; // null = auto-rank best native voice
}
```

### `IndexedDB` Schema (`src/storage/persistenceStore.ts`)
- **Database Name:** `spelling-hello-world-db` (Version `1`)
- **Object Store `wordLists`** (`keyPath: 'id'`):
  - Key `'active'`: `{ id: 'active', words: WordEntry[], difficultyFilter: DifficultyFilter, updatedAt: string }`
- **Object Store `settings`** (`keyPath: 'id'`):
  - Key `'app'`: `{ id: 'app', speech: SpeechSettings, muted: boolean, updatedAt: string }`
- **Fallback:** If `indexedDB` is unavailable or blocked by third-party `<iframe>` storage restrictions (`SecurityError`), `PersistenceStore` falls back to `'memory-fallback'` without throwing.

---

## 4. Milestone Progress

- [x] **Local Git Baseline:** Initialized `main` branch and committed baseline prototype.
- [x] **Milestone 1 — Upgrade Word Audio (Web Speech API):**
  - Added `src/audio/speechService.ts` with native voice ranking (`rankVoices`, `selectBestVoice`), `voiceschanged` handling, child-friendly defaults (`rate: 0.82`, `pitch: 1.08`), `speakWord`, `speakSentence`, and `speakWordAndSentence`.
  - Extended `WordEntry` and `STARTER_WORDS` with `id`, `difficulty`, `sentence`, and `iconId`.
  - Wired **Hear Word** (`Space`) and **Hear Sentence** (`Shift+Space`) buttons into `SpellingScene`, plus voice/rate/pitch controls in `DebugOverlay` (`~`).
- [x] **Milestone 2 — Build Teacher Word-Management Interface:**
  - Added `src/curriculum/wordManager.ts` (decoupled CRUD, difficulty tier filtering, JSON import/export) and `SpellingEngine.setWords()`.
  - Replaced `debugOverlay.ts` with `src/ui/teacherOverlay.ts` (accessible via `~` or header `⚙️` button), featuring **Words & Tiers** and **Audio & Debug** tabs, sentence editing, and JSON backup/restore.
- [x] **Milestone 3 — Implement Persistent Storage (IndexedDB):**
  - Added `src/storage/persistenceStore.ts` (`spelling-hello-world-db` v1 with `wordLists` and `settings` stores) and wired automatic load/save on startup and mutations in `src/main.ts`, with graceful `memory-fallback` for restricted iframes.
  - Added `IndexedDB` / `Session Only` status badge in `TeacherOverlay`.
- [x] **Milestone 4 — Child-Friendly HTML/CSS/SVG UI & Celebrations:**
  - Replaced Phaser 3 with `src/ui/spellingView.ts` and `src/ui/styles.css` (responsive desktop/tablet layout, high-contrast typography, on-screen `⌫` backspace button, inline SVG star-burst confetti & victory trophy, reduced-motion support).
- [x] **Milestone 5 — Lightweight Inline SVG Word Imagery:**
  - Added `src/ui/wordArtwork.ts` with custom inline SVG vector illustrations for concrete words (`cat`, `sun`, `frog`, `star`, `moon`, `boat`, `apple`, `rocket`, `house`, `school`, `earth`, colors, etc.) and procedural SVG medallions for sight/custom words.
- [ ] **GitHub Remote Sync (In progress):**
  - `origin` remote configured (`https://github.com/rsaherron/Agami-Education.git`); awaiting user credential sign-in for `git push -u origin main`.
