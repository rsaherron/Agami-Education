import type { WordEntry } from './wordList';

export const MAX_CONSECUTIVE_STRIKES = 3;

export interface TileOption {
  id: string;
  letter: string;
  used: boolean;
}

export type InputOutcome =
  | 'correct-letter'
  | 'wrong-letter'
  | 'word-complete'
  | 'word-failed'
  | 'ignored';

export interface WordResult {
  entry: WordEntry;
  mistakes: number;
  failures: number;
  skipped: boolean;
}

export interface EngineSnapshot {
  wordIndex: number;
  totalWords: number;
  completedWords: number;
  queueLength: number;
  currentEntry: WordEntry;
  typedLetters: string[];
  tiles: TileOption[];
  mistakesOnWord: number;
  consecutiveMistakes: number;
  maxStrikes: number;
  totalMistakes: number;
  score: number;
  isWordComplete: boolean;
  isWordFailed: boolean;
  isRoundComplete: boolean;
  roundResults: WordResult[];
}

interface WordStats {
  entry: WordEntry;
  totalMistakes: number;
  failures: number;
  completed: boolean;
  skipped: boolean;
}

const DECOY_POOL = 'abcdefghiklmnoprstuw';

export class SpellingEngine {
  private words: WordEntry[];
  private queue: WordEntry[] = [];
  private readonly rng: () => number;
  private readonly shuffle: boolean;

  private wordIndex = 0;
  private typedLetters: string[] = [];
  private tiles: TileOption[] = [];
  private usedTileIds: string[] = [];
  private mistakesOnWord = 0;
  private consecutiveMistakes = 0;
  private totalMistakes = 0;
  private score = 0;
  private isWordComplete = false;
  private isWordFailed = false;
  private isRoundComplete = false;
  private wordStats = new Map<string, WordStats>();
  private resultOrder: string[] = [];

  constructor(
    words: readonly WordEntry[],
    rng: () => number = Math.random,
    shuffle = false,
  ) {
    if (words.length === 0) {
      throw new Error('SpellingEngine requires at least one word.');
    }
    this.words = [...words];
    this.rng = rng;
    this.shuffle = shuffle;
    if (this.shuffle) {
      this.shuffleWords();
    }
    this.queue = [...this.words];
    this.loadWord(0);
  }

  public setWords(words: readonly WordEntry[]): void {
    if (words.length === 0) {
      throw new Error('SpellingEngine requires at least one word.');
    }
    this.words = [...words];
    this.reset();
  }

  public getSnapshot(): EngineSnapshot {
    return {
      wordIndex: this.wordIndex,
      totalWords: this.words.length,
      completedWords: this.getCompletedWordsCount(),
      queueLength: this.queue.length,
      currentEntry: this.queue[this.wordIndex],
      typedLetters: [...this.typedLetters],
      tiles: this.tiles.map((t) => ({ ...t })),
      mistakesOnWord: this.mistakesOnWord,
      consecutiveMistakes: this.consecutiveMistakes,
      maxStrikes: MAX_CONSECUTIVE_STRIKES,
      totalMistakes: this.totalMistakes,
      score: this.score,
      isWordComplete: this.isWordComplete,
      isWordFailed: this.isWordFailed,
      isRoundComplete: this.isRoundComplete,
      roundResults: this.buildRoundResults(),
    };
  }

  public getWords(): readonly WordEntry[] {
    return this.words;
  }

  public submitLetter(rawLetter: string): InputOutcome {
    if (this.isRoundComplete || this.isWordComplete || this.isWordFailed) {
      return 'ignored';
    }

    const letter = rawLetter.trim().toLowerCase();
    if (!/^[a-z']$/.test(letter)) {
      return 'ignored';
    }

    const target = this.queue[this.wordIndex].word.toLowerCase();
    const expected = target[this.typedLetters.length];

    if (letter !== expected) {
      return this.recordWrongInput();
    }

    const matchingTile = this.tiles.find((t) => !t.used && t.letter === letter);
    if (matchingTile) {
      matchingTile.used = true;
      this.usedTileIds.push(matchingTile.id);
    }

    return this.acceptCorrectLetter(letter, target);
  }

  public submitTile(tileId: string): InputOutcome {
    if (this.isRoundComplete || this.isWordComplete || this.isWordFailed) {
      return 'ignored';
    }

    const tile = this.tiles.find((t) => t.id === tileId);
    if (!tile || tile.used) {
      return 'ignored';
    }

    const target = this.queue[this.wordIndex].word.toLowerCase();
    const expected = target[this.typedLetters.length];

    if (tile.letter !== expected) {
      return this.recordWrongInput();
    }

    tile.used = true;
    this.usedTileIds.push(tile.id);
    return this.acceptCorrectLetter(tile.letter, target);
  }

  public backspace(): boolean {
    if (
      this.isRoundComplete ||
      this.isWordComplete ||
      this.isWordFailed ||
      this.typedLetters.length === 0
    ) {
      return false;
    }

    this.typedLetters.pop();
    const lastTileId = this.usedTileIds.pop();
    if (lastTileId) {
      const tile = this.tiles.find((t) => t.id === lastTileId);
      if (tile) {
        tile.used = false;
      }
    }
    return true;
  }

  public advanceToNextWord(): boolean {
    if (this.isRoundComplete) {
      return false;
    }

    if (this.wordIndex + 1 >= this.queue.length) {
      this.isRoundComplete = true;
      return true;
    }

    this.loadWord(this.wordIndex + 1);
    return true;
  }

  public skipWord(): void {
    if (this.isRoundComplete) {
      return;
    }
    if (!this.isWordComplete && !this.isWordFailed) {
      const currentEntry = this.queue[this.wordIndex];
      const stats = this.getOrCreateWordStats(currentEntry);
      stats.skipped = true;
      stats.completed = false;
    }
    this.advanceToNextWord();
  }

  public jumpToWord(index: number): void {
    const clamped = Math.max(0, Math.min(index, this.queue.length - 1));
    this.isRoundComplete = false;
    this.loadWord(clamped);
  }

  public revealCurrentWord(): void {
    if (this.isRoundComplete || this.isWordComplete || this.isWordFailed) {
      return;
    }
    const target = this.queue[this.wordIndex].word.toLowerCase();
    while (this.typedLetters.length < target.length) {
      const nextLetter = target[this.typedLetters.length];
      this.submitLetter(nextLetter);
    }
  }

  public reset(): void {
    this.score = 0;
    this.totalMistakes = 0;
    this.isRoundComplete = false;
    this.wordStats.clear();
    this.resultOrder = [];
    if (this.shuffle) {
      this.shuffleWords();
    }
    this.queue = [...this.words];
    this.loadWord(0);
  }

  private shuffleWords(): void {
    for (let i = this.words.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.words[i], this.words[j]] = [this.words[j], this.words[i]];
    }
  }

  private recordWrongInput(): InputOutcome {
    const currentEntry = this.queue[this.wordIndex];
    const stats = this.getOrCreateWordStats(currentEntry);

    this.mistakesOnWord += 1;
    this.consecutiveMistakes += 1;
    this.totalMistakes += 1;
    stats.totalMistakes += 1;

    if (this.consecutiveMistakes >= MAX_CONSECUTIVE_STRIKES) {
      this.isWordFailed = true;
      stats.failures += 1;
      this.requeueFailedWord(currentEntry);
      return 'word-failed';
    }

    return 'wrong-letter';
  }

  private requeueFailedWord(entry: WordEntry): void {
    const remainingCount = this.queue.length - (this.wordIndex + 1);
    if (remainingCount > 0) {
      const offset = Math.max(
        0,
        Math.min(remainingCount - 1, Math.floor(this.rng() * remainingCount)),
      );
      const insertIndex = this.wordIndex + 2 + offset;
      this.queue.splice(insertIndex, 0, entry);
    } else {
      this.queue.push(entry);
    }
  }

  private acceptCorrectLetter(letter: string, target: string): InputOutcome {
    this.consecutiveMistakes = 0;
    this.typedLetters.push(letter);

    if (this.typedLetters.length === target.length) {
      this.isWordComplete = true;
      const currentEntry = this.queue[this.wordIndex];
      const stats = this.getOrCreateWordStats(currentEntry);
      this.score += stats.totalMistakes === 0 ? 10 : 5;
      stats.completed = true;
      stats.skipped = false;
      return 'word-complete';
    }

    return 'correct-letter';
  }

  private getOrCreateWordStats(entry: WordEntry): WordStats {
    let stats = this.wordStats.get(entry.id);
    if (!stats) {
      stats = {
        entry,
        totalMistakes: 0,
        failures: 0,
        completed: false,
        skipped: false,
      };
      this.wordStats.set(entry.id, stats);
      this.resultOrder.push(entry.id);
    }
    return stats;
  }

  private getCompletedWordsCount(): number {
    let count = 0;
    for (const stats of this.wordStats.values()) {
      if (stats.completed || stats.skipped) {
        count += 1;
      }
    }
    return count;
  }

  private buildRoundResults(): WordResult[] {
    const results: WordResult[] = [];
    for (const id of this.resultOrder) {
      const stats = this.wordStats.get(id);
      if (stats && (stats.completed || stats.skipped)) {
        results.push({
          entry: stats.entry,
          mistakes: stats.totalMistakes,
          failures: stats.failures,
          skipped: stats.skipped,
        });
      }
    }
    return results;
  }

  private loadWord(index: number): void {
    this.wordIndex = index;
    this.typedLetters = [];
    this.usedTileIds = [];
    this.mistakesOnWord = 0;
    this.consecutiveMistakes = 0;
    this.isWordComplete = false;
    this.isWordFailed = false;
    this.tiles = this.buildTiles(this.queue[index].word.toLowerCase());
  }

  private buildTiles(word: string): TileOption[] {
    const letters = word.split('');
    const decoyCount = 2;
    const decoys: string[] = [];

    let attempts = 0;
    while (decoys.length < decoyCount && attempts < 40) {
      attempts += 1;
      const idx = Math.floor(this.rng() * DECOY_POOL.length);
      const candidate = DECOY_POOL[idx];
      if (!letters.includes(candidate) && !decoys.includes(candidate)) {
        decoys.push(candidate);
      }
    }

    const combined = [...letters, ...decoys];
    // Fisher-Yates shuffle
    for (let i = combined.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [combined[i], combined[j]] = [combined[j], combined[i]];
    }

    return combined.map((letter, idx) => ({
      id: `w${this.wordIndex}-t${idx}-${letter}`,
      letter,
      used: false,
    }));
  }
}
