import type { WordEntry } from './wordList';

export interface TileOption {
  id: string;
  letter: string;
  used: boolean;
}

export type InputOutcome =
  | 'correct-letter'
  | 'wrong-letter'
  | 'word-complete'
  | 'ignored';

export interface WordResult {
  entry: WordEntry;
  mistakes: number;
  skipped: boolean;
}

export interface EngineSnapshot {
  wordIndex: number;
  totalWords: number;
  currentEntry: WordEntry;
  typedLetters: string[];
  tiles: TileOption[];
  mistakesOnWord: number;
  totalMistakes: number;
  score: number;
  isWordComplete: boolean;
  isRoundComplete: boolean;
  roundResults: WordResult[];
}

const DECOY_POOL = 'abcdefghiklmnoprstuw';

export class SpellingEngine {
  private words: WordEntry[];
  private readonly rng: () => number;
  private readonly shuffle: boolean;

  private wordIndex = 0;
  private typedLetters: string[] = [];
  private tiles: TileOption[] = [];
  private usedTileIds: string[] = [];
  private mistakesOnWord = 0;
  private totalMistakes = 0;
  private score = 0;
  private isWordComplete = false;
  private isRoundComplete = false;
  private wordResults: WordResult[] = [];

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
      currentEntry: this.words[this.wordIndex],
      typedLetters: [...this.typedLetters],
      tiles: this.tiles.map((t) => ({ ...t })),
      mistakesOnWord: this.mistakesOnWord,
      totalMistakes: this.totalMistakes,
      score: this.score,
      isWordComplete: this.isWordComplete,
      isRoundComplete: this.isRoundComplete,
      roundResults: this.wordResults.map((r) => ({ ...r })),
    };
  }

  public getWords(): readonly WordEntry[] {
    return this.words;
  }

  public submitLetter(rawLetter: string): InputOutcome {
    if (this.isRoundComplete || this.isWordComplete) {
      return 'ignored';
    }

    const letter = rawLetter.trim().toLowerCase();
    if (!/^[a-z']$/.test(letter)) {
      return 'ignored';
    }

    const target = this.words[this.wordIndex].word.toLowerCase();
    const expected = target[this.typedLetters.length];

    if (letter !== expected) {
      this.mistakesOnWord += 1;
      this.totalMistakes += 1;
      return 'wrong-letter';
    }

    const matchingTile = this.tiles.find((t) => !t.used && t.letter === letter);
    if (matchingTile) {
      matchingTile.used = true;
      this.usedTileIds.push(matchingTile.id);
    }

    return this.acceptCorrectLetter(letter, target);
  }

  public submitTile(tileId: string): InputOutcome {
    if (this.isRoundComplete || this.isWordComplete) {
      return 'ignored';
    }

    const tile = this.tiles.find((t) => t.id === tileId);
    if (!tile || tile.used) {
      return 'ignored';
    }

    const target = this.words[this.wordIndex].word.toLowerCase();
    const expected = target[this.typedLetters.length];

    if (tile.letter !== expected) {
      this.mistakesOnWord += 1;
      this.totalMistakes += 1;
      return 'wrong-letter';
    }

    tile.used = true;
    this.usedTileIds.push(tile.id);
    return this.acceptCorrectLetter(tile.letter, target);
  }

  public backspace(): boolean {
    if (this.isRoundComplete || this.isWordComplete || this.typedLetters.length === 0) {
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

    if (this.wordIndex + 1 >= this.words.length) {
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
    if (!this.isWordComplete) {
      this.recordWordResult(
        this.words[this.wordIndex],
        this.mistakesOnWord,
        true,
      );
    }
    this.advanceToNextWord();
  }

  public jumpToWord(index: number): void {
    const clamped = Math.max(0, Math.min(index, this.words.length - 1));
    this.isRoundComplete = false;
    this.loadWord(clamped);
  }

  public revealCurrentWord(): void {
    if (this.isRoundComplete || this.isWordComplete) {
      return;
    }
    const target = this.words[this.wordIndex].word.toLowerCase();
    while (this.typedLetters.length < target.length) {
      const nextLetter = target[this.typedLetters.length];
      this.submitLetter(nextLetter);
    }
  }

  public reset(): void {
    this.score = 0;
    this.totalMistakes = 0;
    this.isRoundComplete = false;
    this.wordResults = [];
    if (this.shuffle) {
      this.shuffleWords();
    }
    this.loadWord(0);
  }

  private shuffleWords(): void {
    for (let i = this.words.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [this.words[i], this.words[j]] = [this.words[j], this.words[i]];
    }
  }

  private acceptCorrectLetter(letter: string, target: string): InputOutcome {
    this.typedLetters.push(letter);

    if (this.typedLetters.length === target.length) {
      this.isWordComplete = true;
      this.score += this.mistakesOnWord === 0 ? 10 : 5;
      this.recordWordResult(
        this.words[this.wordIndex],
        this.mistakesOnWord,
        false,
      );
      return 'word-complete';
    }

    return 'correct-letter';
  }

  private recordWordResult(
    entry: WordEntry,
    mistakes: number,
    skipped: boolean,
  ): void {
    const existingIdx = this.wordResults.findIndex((r) => r.entry.id === entry.id);
    const record: WordResult = { entry, mistakes, skipped };
    if (existingIdx >= 0) {
      this.wordResults[existingIdx] = record;
    } else {
      this.wordResults.push(record);
    }
  }

  private loadWord(index: number): void {
    this.wordIndex = index;
    this.typedLetters = [];
    this.usedTileIds = [];
    this.mistakesOnWord = 0;
    this.isWordComplete = false;
    this.tiles = this.buildTiles(this.words[index].word.toLowerCase());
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
