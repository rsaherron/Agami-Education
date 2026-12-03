import { describe, expect, it } from 'vitest';
import { SpellingEngine } from './spellingEngine';
import type { WordEntry } from './wordList';

const TEST_WORDS: WordEntry[] = [
  {
    id: 'test-cat',
    word: 'cat',
    hint: 'Meow',
    sentence: 'The cat sat on the mat.',
    difficulty: 'easy',
    emoji: '🐱',
    iconId: 'cat',
  },
  {
    id: 'test-sun',
    word: 'sun',
    hint: 'Bright',
    sentence: 'The sun is warm.',
    difficulty: 'easy',
    emoji: '☀️',
    iconId: 'sun',
  },
];

function createFixedRng(seed = 0.25): () => number {
  let state = seed;
  return () => {
    state = (state * 9301 + 49297) % 233280;
    return state / 233280;
  };
}

describe('SpellingEngine', () => {
  it('initializes with the first word and includes all required letters plus decoys', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());
    const snap = engine.getSnapshot();

    expect(snap.wordIndex).toBe(0);
    expect(snap.currentEntry.word).toBe('cat');
    expect(snap.typedLetters).toEqual([]);
    expect(snap.tiles.length).toBe(5); // 3 word letters + 2 decoys

    const tileLetters = snap.tiles.map((t) => t.letter);
    expect(tileLetters).toContain('c');
    expect(tileLetters).toContain('a');
    expect(tileLetters).toContain('t');
  });

  it('tracks correct letters, mistakes, and word completion via keyboard input', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());

    expect(engine.submitLetter('x')).toBe('wrong-letter');
    expect(engine.getSnapshot().mistakesOnWord).toBe(1);
    expect(engine.getSnapshot().typedLetters).toEqual([]);

    expect(engine.submitLetter('C')).toBe('correct-letter');
    expect(engine.submitLetter('a')).toBe('correct-letter');
    expect(engine.submitLetter('t')).toBe('word-complete');

    const snap = engine.getSnapshot();
    expect(snap.isWordComplete).toBe(true);
    expect(snap.score).toBe(5); // 5 points when mistakes > 0
  });

  it('awards full points for a mistake-free word and handles tile clicks + backspace', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());
    const tiles = engine.getSnapshot().tiles;

    const cTile = tiles.find((t) => t.letter === 'c')!;
    const aTile = tiles.find((t) => t.letter === 'a')!;
    const tTile = tiles.find((t) => t.letter === 't')!;

    expect(engine.submitTile(cTile.id)).toBe('correct-letter');
    expect(engine.getSnapshot().tiles.find((t) => t.id === cTile.id)?.used).toBe(true);

    expect(engine.backspace()).toBe(true);
    expect(engine.getSnapshot().typedLetters).toEqual([]);
    expect(engine.getSnapshot().tiles.find((t) => t.id === cTile.id)?.used).toBe(false);

    expect(engine.submitTile(cTile.id)).toBe('correct-letter');
    expect(engine.submitTile(aTile.id)).toBe('correct-letter');
    expect(engine.submitTile(tTile.id)).toBe('word-complete');
    expect(engine.getSnapshot().score).toBe(10);
  });

  it('advances across words, finishes the round, and resets cleanly', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());

    engine.revealCurrentWord();
    expect(engine.getSnapshot().isWordComplete).toBe(true);

    engine.advanceToNextWord();
    expect(engine.getSnapshot().wordIndex).toBe(1);
    expect(engine.getSnapshot().currentEntry.word).toBe('sun');

    engine.skipWord();
    expect(engine.getSnapshot().isRoundComplete).toBe(true);

    engine.reset();
    const snap = engine.getSnapshot();
    expect(snap.wordIndex).toBe(0);
    expect(snap.score).toBe(0);
    expect(snap.totalMistakes).toBe(0);
    expect(snap.isRoundComplete).toBe(false);
  });

  it('supports jumping directly to a word index for debug playtesting', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());
    engine.jumpToWord(1);
    expect(engine.getSnapshot().currentEntry.word).toBe('sun');

    engine.jumpToWord(99);
    expect(engine.getSnapshot().wordIndex).toBe(1);
  });

  it('replaces active words via setWords and resets round state', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());
    engine.submitLetter('c');
    expect(engine.getSnapshot().typedLetters).toEqual(['c']);

    engine.setWords([
      {
        id: 'new-star',
        word: 'star',
        hint: 'Night sky',
        sentence: 'The star is bright.',
        difficulty: 'easy',
        emoji: '⭐',
      },
    ]);

    const snap = engine.getSnapshot();
    expect(snap.totalWords).toBe(1);
    expect(snap.currentEntry.word).toBe('star');
    expect(snap.typedLetters).toEqual([]);
    expect(snap.score).toBe(0);
  });

  it('supports apostrophes in contractions such as don\'t', () => {
    const engine = new SpellingEngine(
      [
        {
          id: 'test-dont',
          word: "don't",
          hint: 'Do not',
          sentence: "Don't forget!",
          difficulty: 'medium',
          emoji: '🪴',
        },
      ],
      createFixedRng(),
    );

    expect(engine.submitLetter('d')).toBe('correct-letter');
    expect(engine.submitLetter('o')).toBe('correct-letter');
    expect(engine.submitLetter('n')).toBe('correct-letter');
    expect(engine.submitLetter("'")).toBe('correct-letter');
    expect(engine.submitLetter('t')).toBe('word-complete');
  });

  it('shuffles word order on init and reset when shuffle is enabled', () => {
    const manyWords: WordEntry[] = ['one', 'two', 'three', 'four', 'five'].map(
      (w) => ({
        id: `id-${w}`,
        word: w,
        hint: w,
        sentence: `${w}.`,
        difficulty: 'easy',
        emoji: '📝',
      }),
    );

    const engine = new SpellingEngine(manyWords, createFixedRng(0.42), true);
    const firstOrder = engine.getWords().map((w) => w.word);
    expect(firstOrder).not.toEqual(['one', 'two', 'three', 'four', 'five']);
    expect([...firstOrder].sort()).toEqual(['five', 'four', 'one', 'three', 'two']);

    engine.reset();
    const secondOrder = engine.getWords().map((w) => w.word);
    expect([...secondOrder].sort()).toEqual(['five', 'four', 'one', 'three', 'two']);
    expect(secondOrder).not.toEqual(firstOrder);
  });

  it('records per-word round results (perfect, missed with error counts, and skipped) and resets cleanly', () => {
    const threeWords: WordEntry[] = [
      ...TEST_WORDS,
      {
        id: 'test-hat',
        word: 'hat',
        hint: 'Wear on head',
        sentence: 'Put on your hat.',
        difficulty: 'easy',
        emoji: '🎩',
      },
    ];
    const engine = new SpellingEngine(threeWords, createFixedRng());

    // Word 1: 'cat' spelled perfectly
    engine.submitLetter('c');
    engine.submitLetter('a');
    engine.submitLetter('t');
    engine.advanceToNextWord();

    // Word 2: 'sun' spelled with 2 mistakes
    engine.submitLetter('z');
    engine.submitLetter('q');
    engine.submitLetter('s');
    engine.submitLetter('u');
    engine.submitLetter('n');
    engine.advanceToNextWord();

    // Word 3: 'hat' skipped after 1 mistake
    engine.submitLetter('x');
    engine.skipWord();

    const snap = engine.getSnapshot();
    expect(snap.isRoundComplete).toBe(true);
    expect(snap.roundResults).toEqual([
      { entry: threeWords[0], mistakes: 0, skipped: false },
      { entry: threeWords[1], mistakes: 2, skipped: false },
      { entry: threeWords[2], mistakes: 1, skipped: true },
    ]);

    engine.reset();
    expect(engine.getSnapshot().roundResults).toEqual([]);

    engine.submitLetter('c');
    engine.submitLetter('a');
    engine.submitLetter('t');
    expect(engine.getSnapshot().roundResults).toHaveLength(1);

    engine.setWords(TEST_WORDS);
    expect(engine.getSnapshot().roundResults).toEqual([]);
  });
});
