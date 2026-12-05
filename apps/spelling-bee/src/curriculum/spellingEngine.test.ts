import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ROUND_LENGTH,
  MAX_CONSECUTIVE_STRIKES,
  ROUND_LENGTH_OPTIONS,
  SpellingEngine,
} from './spellingEngine';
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
      { entry: threeWords[0], mistakes: 0, failures: 0, skipped: false },
      { entry: threeWords[1], mistakes: 2, failures: 0, skipped: false },
      { entry: threeWords[2], mistakes: 1, failures: 0, skipped: true },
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

  it('fails a word on 3 consecutive mistakes, locks input until advance, and re-queues randomly without back-to-back repeats', () => {
    const fourWords: WordEntry[] = [
      ...TEST_WORDS,
      {
        id: 'test-hat',
        word: 'hat',
        hint: 'Wear on head',
        sentence: 'Put on your hat.',
        difficulty: 'easy',
        emoji: '🎩',
      },
      {
        id: 'test-dog',
        word: 'dog',
        hint: 'Barks',
        sentence: 'The dog runs fast.',
        difficulty: 'easy',
        emoji: '🐶',
      },
    ];

    // Check across different RNG outputs that failed word is never immediately next
    // and can land at different valid positions in [wordIndex + 2, queue.length].
    const retryPositions = new Set<number>();
    for (const fixedVal of [0.0, 0.5, 0.99]) {
      const engine = new SpellingEngine(fourWords, () => fixedVal);
      expect(MAX_CONSECUTIVE_STRIKES).toBe(3);

      // Type one correct letter first so we can verify backspace is also blocked once failed
      expect(engine.submitLetter('c')).toBe('correct-letter');
      expect(engine.submitLetter('z')).toBe('wrong-letter');
      expect(engine.getSnapshot().consecutiveMistakes).toBe(1);
      expect(engine.submitLetter('q')).toBe('wrong-letter');
      expect(engine.getSnapshot().consecutiveMistakes).toBe(2);
      expect(engine.submitLetter('x')).toBe('word-failed');

      const failedSnap = engine.getSnapshot();
      expect(failedSnap.isWordFailed).toBe(true);
      expect(failedSnap.isWordComplete).toBe(false);
      expect(failedSnap.consecutiveMistakes).toBe(3);
      expect(failedSnap.maxStrikes).toBe(3);
      expect(failedSnap.mistakesOnWord).toBe(3);
      expect(failedSnap.totalMistakes).toBe(3);
      expect(failedSnap.totalWords).toBe(4);
      expect(failedSnap.completedWords).toBe(0);
      expect(failedSnap.queueLength).toBe(5);
      expect(failedSnap.roundResults).toEqual([]);

      // Inputs must be ignored while word is in failed state
      expect(engine.submitLetter('a')).toBe('ignored');
      const unusedTile = failedSnap.tiles.find((t) => !t.used)!;
      expect(engine.submitTile(unusedTile.id)).toBe('ignored');
      expect(engine.backspace()).toBe(false);
      engine.revealCurrentWord();
      expect(engine.getSnapshot().isWordComplete).toBe(false);
      expect(engine.getSnapshot().totalMistakes).toBe(3);

      // Walk through the rest of the queue
      const visitedOrder: string[] = [failedSnap.currentEntry.word];
      while (!engine.getSnapshot().isRoundComplete) {
        engine.advanceToNextWord();
        const cur = engine.getSnapshot();
        if (cur.isRoundComplete) {
          break;
        }
        expect(cur.isWordFailed).toBe(false);
        expect(cur.consecutiveMistakes).toBe(0);
        visitedOrder.push(cur.currentEntry.word);
        engine.revealCurrentWord();
      }

      // Next word after failing 'cat' MUST be 'sun' (never 'cat' back-to-back)
      expect(visitedOrder[0]).toBe('cat');
      expect(visitedOrder[1]).toBe('sun');
      const retryIdx = visitedOrder.indexOf('cat', 1);
      expect(retryIdx).toBeGreaterThanOrEqual(2);
      expect(retryIdx).toBeLessThanOrEqual(4);
      retryPositions.add(retryIdx);
    }

    // With fixedVal = 0.0, 0.5, 0.99 across remainingCount = 3, all 3 slots (2, 3, 4) are hit
    expect(retryPositions).toEqual(new Set([2, 3, 4]));
  });

  it('does not fail on non-consecutive mistakes (2 wrong -> 1 right -> 2 wrong)', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());

    expect(engine.submitLetter('z')).toBe('wrong-letter');
    expect(engine.submitLetter('q')).toBe('wrong-letter');
    expect(engine.getSnapshot().consecutiveMistakes).toBe(2);

    // Correct letter resets consecutive strike count
    expect(engine.submitLetter('c')).toBe('correct-letter');
    expect(engine.getSnapshot().consecutiveMistakes).toBe(0);
    expect(engine.getSnapshot().mistakesOnWord).toBe(2);

    // Two more wrong letters should NOT fail the word
    expect(engine.submitLetter('x')).toBe('wrong-letter');
    expect(engine.submitLetter('w')).toBe('wrong-letter');
    expect(engine.getSnapshot().consecutiveMistakes).toBe(2);
    expect(engine.getSnapshot().isWordFailed).toBe(false);
    expect(engine.getSnapshot().queueLength).toBe(2);

    // Finish the word cleanly from here
    expect(engine.submitLetter('a')).toBe('correct-letter');
    expect(engine.getSnapshot().consecutiveMistakes).toBe(0);
    expect(engine.submitLetter('t')).toBe('word-complete');

    const snap = engine.getSnapshot();
    expect(snap.isWordComplete).toBe(true);
    expect(snap.isWordFailed).toBe(false);
    expect(snap.score).toBe(5);
    expect(snap.totalMistakes).toBe(4);
    expect(snap.roundResults).toEqual([
      { entry: TEST_WORDS[0], mistakes: 4, failures: 0, skipped: false },
    ]);
  });

  it('re-queues the last remaining word immediately next and blocks round completion until solved', () => {
    const engine = new SpellingEngine([TEST_WORDS[0]], createFixedRng());

    // Fail the only word via tile clicks
    const wrongTile = engine
      .getSnapshot()
      .tiles.find((t) => t.letter !== 'c')!;
    expect(engine.submitTile(wrongTile.id)).toBe('wrong-letter');
    expect(engine.submitTile(wrongTile.id)).toBe('wrong-letter');
    expect(engine.submitTile(wrongTile.id)).toBe('word-failed');

    expect(engine.getSnapshot().queueLength).toBe(2);
    expect(engine.getSnapshot().completedWords).toBe(0);
    expect(engine.getSnapshot().isRoundComplete).toBe(false);

    // Advancing moves to the retry of 'cat', NOT round complete
    expect(engine.advanceToNextWord()).toBe(true);
    const retrySnap = engine.getSnapshot();
    expect(retrySnap.isRoundComplete).toBe(false);
    expect(retrySnap.currentEntry.id).toBe('test-cat');
    expect(retrySnap.wordIndex).toBe(1);
    expect(retrySnap.consecutiveMistakes).toBe(0);
    expect(retrySnap.mistakesOnWord).toBe(0);
    expect(retrySnap.totalMistakes).toBe(3);

    // Solve cleanly on retry
    expect(engine.submitLetter('c')).toBe('correct-letter');
    expect(engine.submitLetter('a')).toBe('correct-letter');
    expect(engine.submitLetter('t')).toBe('word-complete');

    expect(engine.advanceToNextWord()).toBe(true);
    const endSnap = engine.getSnapshot();
    expect(endSnap.isRoundComplete).toBe(true);
    expect(endSnap.completedWords).toBe(1);
    expect(endSnap.totalWords).toBe(1);
    expect(endSnap.score).toBe(5);
    expect(endSnap.totalMistakes).toBe(3);
    expect(endSnap.roundResults).toEqual([
      { entry: TEST_WORDS[0], mistakes: 3, failures: 1, skipped: false },
    ]);
  });

  it('accumulates errors and failures when failing the same word twice and awards 5 points on clean retry', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());

    // Attempt 1 on 'cat': fail (3 mistakes, 1 failure)
    expect(engine.submitLetter('z')).toBe('wrong-letter');
    expect(engine.submitLetter('z')).toBe('wrong-letter');
    expect(engine.submitLetter('z')).toBe('word-failed');
    engine.advanceToNextWord();

    // 'sun' spelled perfectly (+10 points)
    expect(engine.getSnapshot().currentEntry.word).toBe('sun');
    expect(engine.submitLetter('s')).toBe('correct-letter');
    expect(engine.submitLetter('u')).toBe('correct-letter');
    expect(engine.submitLetter('n')).toBe('word-complete');
    expect(engine.getSnapshot().score).toBe(10);
    expect(engine.getSnapshot().completedWords).toBe(1);
    engine.advanceToNextWord();

    // Attempt 2 on 'cat': fail again (cumulative 6 mistakes, 2 failures)
    expect(engine.getSnapshot().currentEntry.word).toBe('cat');
    expect(engine.submitLetter('q')).toBe('wrong-letter');
    expect(engine.submitLetter('q')).toBe('wrong-letter');
    expect(engine.submitLetter('q')).toBe('word-failed');
    expect(engine.getSnapshot().totalMistakes).toBe(6);
    expect(engine.getSnapshot().queueLength).toBe(4);
    engine.advanceToNextWord();

    // Attempt 3 on 'cat': spelled cleanly (0 mistakes on this attempt, 6 cumulative -> +5 points, NOT +10!)
    expect(engine.getSnapshot().currentEntry.word).toBe('cat');
    expect(engine.submitLetter('c')).toBe('correct-letter');
    expect(engine.submitLetter('a')).toBe('correct-letter');
    expect(engine.submitLetter('t')).toBe('word-complete');
    engine.advanceToNextWord();

    const endSnap = engine.getSnapshot();
    expect(endSnap.isRoundComplete).toBe(true);
    expect(endSnap.totalWords).toBe(2);
    expect(endSnap.completedWords).toBe(2);
    expect(endSnap.score).toBe(15); // 10 for 'sun' + 5 for 'cat'
    expect(endSnap.totalMistakes).toBe(6);

    const catResult = endSnap.roundResults.find((r) => r.entry.id === 'test-cat');
    const sunResult = endSnap.roundResults.find((r) => r.entry.id === 'test-sun');
    expect(catResult).toEqual({
      entry: TEST_WORDS[0],
      mistakes: 6,
      failures: 2,
      skipped: false,
    });
    expect(sunResult).toEqual({
      entry: TEST_WORDS[1],
      mistakes: 0,
      failures: 0,
      skipped: false,
    });

    const sumMistakes = endSnap.roundResults.reduce((acc, r) => acc + r.mistakes, 0);
    expect(sumMistakes).toBe(endSnap.totalMistakes);
  });

  it('maintains exact sum(roundResults.mistakes) === totalMistakes across mixed failures, retries, non-consecutive mistakes, and skips', () => {
    const fourWords: WordEntry[] = [
      ...TEST_WORDS,
      {
        id: 'test-hat',
        word: 'hat',
        hint: 'Wear on head',
        sentence: 'Put on your hat.',
        difficulty: 'easy',
        emoji: '🎩',
      },
      {
        id: 'test-dog',
        word: 'dog',
        hint: 'Barks',
        sentence: 'The dog runs fast.',
        difficulty: 'easy',
        emoji: '🐶',
      },
    ];
    const engine = new SpellingEngine(fourWords, createFixedRng(0.17));

    // Word 1 ('cat'): 1 wrong, 1 right ('c'), then 3 consecutive wrong -> 4 mistakes, 1 failure
    expect(engine.submitLetter('z')).toBe('wrong-letter');
    expect(engine.submitLetter('c')).toBe('correct-letter');
    expect(engine.submitLetter('x')).toBe('wrong-letter');
    expect(engine.submitLetter('y')).toBe('wrong-letter');
    expect(engine.submitLetter('w')).toBe('word-failed');
    // Calling skipWord while already failed advances without prematurely marking 'cat' skipped
    engine.skipWord();

    // Process remaining queue dynamically regardless of where 'cat' landed
    let sawCatRetry = false;
    while (!engine.getSnapshot().isRoundComplete) {
      const cur = engine.getSnapshot().currentEntry;
      if (cur.id === 'test-sun') {
        // 1 mistake then solve
        engine.submitLetter('z');
        engine.submitLetter('s');
        engine.submitLetter('u');
        engine.submitLetter('n');
        engine.advanceToNextWord();
      } else if (cur.id === 'test-hat') {
        // Fail once (3 mistakes), then skip on retry after 2 more mistakes
        const alreadyFailed = engine.getSnapshot().wordIndex > 2;
        if (!alreadyFailed) {
          engine.submitLetter('z');
          engine.submitLetter('z');
          expect(engine.submitLetter('z')).toBe('word-failed');
          engine.advanceToNextWord();
        } else {
          engine.submitLetter('x');
          engine.submitLetter('y');
          engine.skipWord();
        }
      } else if (cur.id === 'test-dog') {
        // Perfect
        engine.submitLetter('d');
        engine.submitLetter('o');
        engine.submitLetter('g');
        engine.advanceToNextWord();
      } else if (cur.id === 'test-cat') {
        sawCatRetry = true;
        // 1 extra mistake on retry, then solve (total 5 mistakes, 1 failure)
        engine.submitLetter('z');
        engine.submitLetter('c');
        engine.submitLetter('a');
        engine.submitLetter('t');
        engine.advanceToNextWord();
      }
    }

    expect(sawCatRetry).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.isRoundComplete).toBe(true);
    expect(snap.totalWords).toBe(4);
    expect(snap.completedWords).toBe(4);
    expect(snap.roundResults).toHaveLength(4);

    const byId = new Map(snap.roundResults.map((r) => [r.entry.id, r]));
    expect(byId.get('test-cat')).toEqual({
      entry: fourWords[0],
      mistakes: 5,
      failures: 1,
      skipped: false,
    });
    expect(byId.get('test-sun')).toEqual({
      entry: fourWords[1],
      mistakes: 1,
      failures: 0,
      skipped: false,
    });
    expect(byId.get('test-hat')).toEqual({
      entry: fourWords[2],
      mistakes: 5,
      failures: 1,
      skipped: true,
    });
    expect(byId.get('test-dog')).toEqual({
      entry: fourWords[3],
      mistakes: 0,
      failures: 0,
      skipped: false,
    });

    const sumMistakes = snap.roundResults.reduce((acc, r) => acc + r.mistakes, 0);
    expect(sumMistakes).toBe(11);
    expect(sumMistakes).toBe(snap.totalMistakes);
    // Score: dog (10) + sun (5) + cat (5) + hat skipped (0) = 20
    expect(snap.score).toBe(20);
  });

  it('clears failure state, re-queued entries, and cumulative stats on reset() and setWords()', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());

    // Trigger a failure so queue grows and cumulative map is populated
    engine.submitLetter('z');
    engine.submitLetter('z');
    expect(engine.submitLetter('z')).toBe('word-failed');
    expect(engine.getSnapshot().isWordFailed).toBe(true);
    expect(engine.getSnapshot().queueLength).toBe(3);

    engine.reset();
    let snap = engine.getSnapshot();
    expect(snap.isWordFailed).toBe(false);
    expect(snap.consecutiveMistakes).toBe(0);
    expect(snap.mistakesOnWord).toBe(0);
    expect(snap.totalMistakes).toBe(0);
    expect(snap.completedWords).toBe(0);
    expect(snap.totalWords).toBe(2);
    expect(snap.queueLength).toBe(2);
    expect(snap.roundResults).toEqual([]);

    // Now spelling 'cat' cleanly after reset must award 10 points with 0 mistakes & 0 failures
    engine.submitLetter('c');
    engine.submitLetter('a');
    expect(engine.submitLetter('t')).toBe('word-complete');
    snap = engine.getSnapshot();
    expect(snap.score).toBe(10);
    expect(snap.roundResults).toEqual([
      { entry: TEST_WORDS[0], mistakes: 0, failures: 0, skipped: false },
    ]);

    // Trigger failure on word 2, then replace words via setWords()
    engine.advanceToNextWord();
    engine.submitLetter('z');
    engine.submitLetter('z');
    expect(engine.submitLetter('z')).toBe('word-failed');

    engine.setWords([TEST_WORDS[1]]);
    snap = engine.getSnapshot();
    expect(snap.isWordFailed).toBe(false);
    expect(snap.consecutiveMistakes).toBe(0);
    expect(snap.totalMistakes).toBe(0);
    expect(snap.completedWords).toBe(0);
    expect(snap.totalWords).toBe(1);
    expect(snap.queueLength).toBe(1);
    expect(snap.currentEntry.id).toBe('test-sun');
    expect(snap.roundResults).toEqual([]);
  });

  it('exports round length constants and defaults constructor roundLength to all', () => {
    expect(ROUND_LENGTH_OPTIONS).toEqual([5, 10, 20, 30, 50, 'all']);
    expect(DEFAULT_ROUND_LENGTH).toBe(10);

    const engine = new SpellingEngine(TEST_WORDS, createFixedRng());
    expect(engine.getRoundLength()).toBe('all');
    expect(engine.getPoolSize()).toBe(2);
    const snap = engine.getSnapshot();
    expect(snap.roundLength).toBe('all');
    expect(snap.poolSize).toBe(2);
    expect(snap.totalWords).toBe(2);
  });

  it('slices active words to 5, 10, or all while tracking full poolSize', () => {
    const pool: WordEntry[] = Array.from({ length: 15 }, (_, idx) => ({
      id: `pool-${idx}`,
      word: `word${String.fromCharCode(97 + idx)}`,
      hint: `Hint ${idx}`,
      sentence: `Sentence ${idx}.`,
      difficulty: 'easy',
      emoji: '📝',
    }));

    const engine5 = new SpellingEngine(pool, createFixedRng(), false, 5);
    expect(engine5.getRoundLength()).toBe(5);
    expect(engine5.getPoolSize()).toBe(15);
    expect(engine5.getWords().map((w) => w.id)).toEqual(
      pool.slice(0, 5).map((w) => w.id),
    );
    expect(engine5.getSnapshot().totalWords).toBe(5);
    expect(engine5.getSnapshot().queueLength).toBe(5);
    expect(engine5.getSnapshot().poolSize).toBe(15);
    expect(engine5.getSnapshot().roundLength).toBe(5);

    const engine10 = new SpellingEngine(pool, createFixedRng(), false, 10);
    expect(engine10.getSnapshot().totalWords).toBe(10);
    expect(engine10.getSnapshot().poolSize).toBe(15);
    expect(engine10.getWords()).toHaveLength(10);

    const engineAll = new SpellingEngine(pool, createFixedRng(), false, 'all');
    expect(engineAll.getSnapshot().totalWords).toBe(15);
    expect(engineAll.getSnapshot().poolSize).toBe(15);
    expect(engineAll.getWords()).toHaveLength(15);
  });

  it('caps round words at pool size when pool is smaller than roundLength', () => {
    const engine = new SpellingEngine(TEST_WORDS, createFixedRng(), false, 20);
    const snap = engine.getSnapshot();

    expect(engine.getRoundLength()).toBe(20);
    expect(engine.getPoolSize()).toBe(2);
    expect(snap.roundLength).toBe(20);
    expect(snap.poolSize).toBe(2);
    expect(snap.totalWords).toBe(2);
    expect(snap.queueLength).toBe(2);

    // Expanding the pool via setWords respects the configured roundLength
    const largerPool: WordEntry[] = Array.from({ length: 25 }, (_, idx) => ({
      id: `big-${idx}`,
      word: `big${String.fromCharCode(97 + (idx % 26))}`,
      hint: `Hint ${idx}`,
      sentence: `Sentence ${idx}.`,
      difficulty: 'easy',
      emoji: '📝',
    }));
    engine.setWords(largerPool);
    const updatedSnap = engine.getSnapshot();
    expect(engine.getPoolSize()).toBe(25);
    expect(updatedSnap.poolSize).toBe(25);
    expect(updatedSnap.roundLength).toBe(20);
    expect(updatedSnap.totalWords).toBe(20);
    expect(updatedSnap.queueLength).toBe(20);
  });

  it('draws a fresh shuffled subset from the full pool on reset when shuffle is true', () => {
    const pool: WordEntry[] = Array.from({ length: 20 }, (_, idx) => ({
      id: `shuffle-${idx}`,
      word: `item${String.fromCharCode(97 + idx)}`,
      hint: `Hint ${idx}`,
      sentence: `Sentence ${idx}.`,
      difficulty: 'easy',
      emoji: '🎲',
    }));

    const engine = new SpellingEngine(pool, createFixedRng(0.31), true, 5);
    const firstSubset = engine.getWords().map((w) => w.id);
    expect(firstSubset).toHaveLength(5);
    expect(new Set(firstSubset).size).toBe(5);
    expect(engine.getPoolSize()).toBe(20);

    engine.reset();
    const secondSubset = engine.getWords().map((w) => w.id);
    expect(secondSubset).toHaveLength(5);
    expect(new Set(secondSubset).size).toBe(5);
    expect(engine.getPoolSize()).toBe(20);
    // Draws from the full 20-word pool, not just reshuffling the initial 5 words
    expect(secondSubset).not.toEqual(firstSubset);
    expect([...secondSubset].sort()).not.toEqual([...firstSubset].sort());
  });

  it('updates roundLength via setRoundLength, resets progress, and preserves full pool', () => {
    const pool: WordEntry[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `len-${idx}`,
      word: `w${String.fromCharCode(97 + idx)}`,
      hint: `Hint ${idx}`,
      sentence: `Sentence ${idx}.`,
      difficulty: 'easy',
      emoji: '📏',
    }));

    const engine = new SpellingEngine(pool, createFixedRng(), false, 5);
    engine.revealCurrentWord();
    expect(engine.getSnapshot().score).toBe(10);
    expect(engine.getSnapshot().totalWords).toBe(5);

    engine.setRoundLength(10);
    let snap = engine.getSnapshot();
    expect(engine.getRoundLength()).toBe(10);
    expect(snap.roundLength).toBe(10);
    expect(snap.poolSize).toBe(12);
    expect(snap.totalWords).toBe(10);
    expect(snap.queueLength).toBe(10);
    expect(snap.score).toBe(0);
    expect(snap.wordIndex).toBe(0);
    expect(snap.roundResults).toEqual([]);

    engine.setRoundLength('all');
    snap = engine.getSnapshot();
    expect(engine.getRoundLength()).toBe('all');
    expect(snap.roundLength).toBe('all');
    expect(snap.poolSize).toBe(12);
    expect(snap.totalWords).toBe(12);
    expect(snap.queueLength).toBe(12);
  });

  it('tracks allowedTiers in canonical order via constructor, setWords, and snapshot', () => {
    const mixedWords: WordEntry[] = [
      {
        id: 'h1',
        word: 'galaxy',
        hint: 'Many stars',
        sentence: 'A bright galaxy.',
        difficulty: 'hard',
        emoji: '🌌',
      },
      {
        id: 'e1',
        word: 'cat',
        hint: 'Meow',
        sentence: 'The cat sat.',
        difficulty: 'easy',
        emoji: '🐱',
      },
    ];

    // Derives canonical tiers from words when allowedTiers is omitted
    const derived = new SpellingEngine(mixedWords, createFixedRng());
    expect(derived.getAllowedTiers()).toEqual(['easy', 'hard']);
    expect(derived.getSnapshot().allowedTiers).toEqual(['easy', 'hard']);

    // Respects explicit allowedTiers (deduped & canonically ordered) and returns defensive copies
    const explicit = new SpellingEngine(
      mixedWords,
      createFixedRng(),
      false,
      10,
      ['hard', 'medium', 'easy', 'hard'],
    );
    expect(explicit.getAllowedTiers()).toEqual(['easy', 'medium', 'hard']);
    const snap = explicit.getSnapshot();
    expect(snap.allowedTiers).toEqual(['easy', 'medium', 'hard']);
    snap.allowedTiers.push('easy');
    expect(explicit.getAllowedTiers()).toEqual(['easy', 'medium', 'hard']);

    // Preserved across setRoundLength and reset, updated on setWords
    explicit.setRoundLength(5);
    expect(explicit.getSnapshot().allowedTiers).toEqual(['easy', 'medium', 'hard']);

    explicit.setWords([mixedWords[1]], ['medium', 'easy']);
    expect(explicit.getAllowedTiers()).toEqual(['easy', 'medium']);
    expect(explicit.getSnapshot().allowedTiers).toEqual(['easy', 'medium']);

    explicit.setWords([mixedWords[0]]);
    expect(explicit.getAllowedTiers()).toEqual(['hard']);
    expect(explicit.getSnapshot().allowedTiers).toEqual(['hard']);
  });
});
