import { describe, expect, it, vi } from 'vitest';
import { STARTER_WORDS } from './wordList';
import {
  ALL_DIFFICULTIES,
  normalizeWordDraft,
  WordManager,
} from './wordManager';

describe('WordManager', () => {
  it('initializes with starter words and supports adding, editing, and removing words', () => {
    const manager = new WordManager(STARTER_WORDS);
    const onChange = vi.fn();
    manager.onChange(onChange);

    const added = manager.addWord({
      word: '  Planet ',
      difficulty: 'hard',
      hint: 'A world orbiting a star',
      sentence: 'Earth is a blue planet.',
      emoji: '🪐',
    });

    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.entry.word).toBe('planet');
    expect(added.entry.sentence).toBe('Earth is a blue planet.');
    expect(manager.getAllWords()).toHaveLength(STARTER_WORDS.length + 1);
    expect(onChange).toHaveBeenCalledTimes(1);

    const updated = manager.updateWord(added.entry.id, {
      word: 'planets',
      difficulty: 'medium',
      sentence: 'Many planets orbit the sun.',
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    expect(updated.entry.word).toBe('planets');
    expect(updated.entry.difficulty).toBe('medium');

    const removed = manager.removeWord(added.entry.id);
    expect(removed).toEqual({ ok: true });
    expect(manager.getAllWords()).toHaveLength(STARTER_WORDS.length);
  });

  it('rejects invalid or duplicate words and prevents removing the last word', () => {
    const manager = new WordManager([STARTER_WORDS[0]]);

    expect(manager.addWord({ word: '' }).ok).toBe(false);
    expect(manager.addWord({ word: 'cat123' }).ok).toBe(false);
    expect(manager.addWord({ word: 'CAT' }).ok).toBe(false);

    const lastRemoval = manager.removeWord(STARTER_WORDS[0].id);
    expect(lastRemoval.ok).toBe(false);
  });

  it('filters by difficulty tier and falls back to all when a tier becomes empty', () => {
    const manager = new WordManager([
      {
        id: 'w1',
        word: 'cat',
        hint: 'Meow',
        sentence: 'The cat slept.',
        difficulty: 'easy',
        emoji: '🐱',
      },
      {
        id: 'w2',
        word: 'rocket',
        hint: 'Spacecraft',
        sentence: 'The rocket zoomed.',
        difficulty: 'hard',
        emoji: '🚀',
      },
    ]);

    expect(manager.setDifficultyFilter('medium').ok).toBe(false);

    const hardFilter = manager.setDifficultyFilter('hard');
    expect(hardFilter.ok).toBe(true);
    expect(manager.getActiveWords().map((w) => w.word)).toEqual(['rocket']);

    expect(manager.removeWord('w2')).toEqual({ ok: true });
    expect(manager.getDifficultyFilter()).toBe('all');
    expect(manager.getActiveWords().map((w) => w.word)).toEqual(['cat']);
  });

  it('exports and imports JSON word lists and rejects malformed payloads', () => {
    const manager = new WordManager(STARTER_WORDS);
    const json = manager.exportToJson();

    const target = new WordManager([STARTER_WORDS[0]]);
    const imported = target.importFromJson(json);
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.count).toBe(STARTER_WORDS.length);
    expect(target.getAllWords().map((w) => w.word)).toEqual(
      STARTER_WORDS.map((w) => w.word),
    );

    expect(target.importFromJson('{bad json').ok).toBe(false);
    expect(target.importFromJson('{"words": []}').ok).toBe(false);
    expect(target.importFromJson('[{"word": "123"}]').ok).toBe(false);
    expect(
      target.importFromJson('[{"word": "sun"}, {"word": "SUN"}]').ok,
    ).toBe(false);
  });

  it('accepts contractions with apostrophes and ensures starter words are expanded and balanced across tiers', () => {
    const manager = new WordManager(STARTER_WORDS);
    const words = manager.getAllWords();
    expect(words.length).toBeGreaterThanOrEqual(280);

    const easyCount = words.filter((w) => w.difficulty === 'easy').length;
    const mediumCount = words.filter((w) => w.difficulty === 'medium').length;
    const hardCount = words.filter((w) => w.difficulty === 'hard').length;
    expect(easyCount).toBeGreaterThanOrEqual(80);
    expect(mediumCount).toBeGreaterThanOrEqual(80);
    expect(hardCount).toBeGreaterThanOrEqual(80);
    expect(
      Math.max(easyCount, mediumCount, hardCount) -
        Math.min(easyCount, mediumCount, hardCount),
    ).toBeLessThanOrEqual(20);

    const uniqueWords = new Set(words.map((w) => w.word));
    expect(uniqueWords.size).toBe(words.length);

    const customContraction = manager.addWord({
      word: "can't",
      difficulty: 'medium',
      sentence: "I can't wait for recess.",
    });
    expect(customContraction.ok).toBe(true);
  });

  it('validates every starter word for uniqueness, WordManager rules, and non-spoiler hints', () => {
    const seenIds = new Set<string>();
    const seenWords = new Set<string>();

    for (const entry of STARTER_WORDS) {
      expect(entry.id).toMatch(/^starter-[a-z0-9-]+$/);
      expect(seenIds.has(entry.id)).toBe(false);
      seenIds.add(entry.id);

      expect(entry.word).toBe(entry.word.toLowerCase());
      expect(seenWords.has(entry.word)).toBe(false);
      seenWords.add(entry.word);

      const normalized = normalizeWordDraft(entry, entry.id);
      expect(normalized.ok).toBe(true);
      if (normalized.ok) {
        expect(normalized.entry.word).toBe(entry.word);
        expect(normalized.entry.difficulty).toBe(entry.difficulty);
        expect(normalized.entry.hint).toBe(entry.hint);
        expect(normalized.entry.sentence).toBe(entry.sentence);
        expect(normalized.entry.emoji).toBe(entry.emoji);
      }

      expect(entry.hint.trim().length).toBeGreaterThan(0);
      expect(entry.sentence.trim().length).toBeGreaterThan(0);
      expect(entry.emoji.trim().length).toBeGreaterThan(0);

      // Ensure the hint never spoils its own target word (case-insensitive whole-word check)
      const escapedWord = entry.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const wholeWordRegex = new RegExp(
        `(?:^|[^a-zA-Z0-9'])${escapedWord}(?:$|[^a-zA-Z0-9'])`,
        'i',
      );
      expect(wholeWordRegex.test(entry.hint)).toBe(false);
    }
  });

  it('toggles individual words and all words on/off for targeted test sets', () => {
    const manager = new WordManager(STARTER_WORDS.slice(0, 3));
    const all = manager.getAllWords();

    expect(manager.getActiveWords()).toHaveLength(3);

    // Toggle all off
    expect(manager.toggleAllEnabled()).toBe(false);
    expect(manager.getActiveWords()).toHaveLength(0);

    // Enable just one word to test
    expect(manager.setWordEnabled(all[1].id, true).ok).toBe(true);
    expect(manager.getActiveWords().map((w) => w.id)).toEqual([all[1].id]);

    // Toggle all when partially enabled turns all back on
    expect(manager.toggleAllEnabled()).toBe(true);
    expect(manager.getActiveWords()).toHaveLength(3);
  });

  it('leaves hint empty when omitted and strips legacy spoiler fallback hints', () => {
    const manager = new WordManager([STARTER_WORDS[0]]);

    const added = manager.addWord({ word: 'galaxy' });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.entry.hint).toBe('');

    // Legacy saved words loaded via replaceWords have the old spoiler hint cleared
    manager.replaceWords([
      {
        id: 'legacy-1',
        word: 'nebula',
        hint: 'Spell the word "nebula".',
        sentence: '',
        difficulty: 'medium',
        emoji: '🌌',
      },
      {
        id: 'custom-2',
        word: 'comet',
        hint: 'An icy visitor with a glowing tail',
        sentence: 'A bright comet crossed the sky.',
        difficulty: 'medium',
        emoji: '☄️',
      },
    ]);

    const loaded = manager.getAllWords();
    expect(loaded[0].hint).toBe('');
    expect(loaded[1].hint).toBe('An icy visitor with a glowing tail');

    // Legacy hints in imported JSON are also stripped
    const imported = manager.importFromJson(
      JSON.stringify([
        { word: 'meteor', hint: 'Spell the word "meteor".' },
        { word: 'orbit', hint: 'The path a planet takes around a star' },
      ]),
    );
    expect(imported.ok).toBe(true);
    if (!imported.ok) return;
    expect(imported.words[0].hint).toBe('');
    expect(imported.words[1].hint).toBe('The path a planet takes around a star');
  });

  it('supports multi-select difficulty tiers via toggleTier and setEnabledTiers with safety guards', () => {
    expect(ALL_DIFFICULTIES).toEqual(['easy', 'medium', 'hard']);

    const manager = new WordManager([
      {
        id: 'e1',
        word: 'cat',
        hint: 'Meow',
        sentence: 'The cat purred.',
        difficulty: 'easy',
        emoji: '🐱',
      },
      {
        id: 'm1',
        word: 'planet',
        hint: 'Orbits a star',
        sentence: 'Earth is a planet.',
        difficulty: 'medium',
        emoji: '🪐',
      },
      {
        id: 'h1',
        word: 'telescope',
        hint: 'Looks at stars',
        sentence: 'Look through the telescope.',
        difficulty: 'hard',
        emoji: '🔭',
      },
    ]);

    expect(manager.getEnabledTiers()).toEqual(['easy', 'medium', 'hard']);
    expect(manager.getWordsForTiers(['hard', 'easy']).map((w) => w.id)).toEqual([
      'e1',
      'h1',
    ]);

    // Toggle off hard -> Easy + Medium
    expect(manager.toggleTier('hard').ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['easy', 'medium']);
    expect(manager.getDifficultyFilter()).toBe('all');
    expect(manager.getActiveWords().map((w) => w.id)).toEqual(['e1', 'm1']);

    // Toggle off easy -> Medium only
    expect(manager.toggleTier('easy').ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['medium']);
    expect(manager.getDifficultyFilter()).toBe('medium');
    expect(manager.getActiveWords().map((w) => w.id)).toEqual(['m1']);

    // Refuses to turn off the last remaining enabled tier
    expect(manager.toggleTier('medium').ok).toBe(false);
    expect(manager.getEnabledTiers()).toEqual(['medium']);

    // Toggle hard back on -> Medium + Hard
    expect(manager.toggleTier('hard').ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['medium', 'hard']);
    expect(manager.getDifficultyFilter()).toBe('all');
    expect(manager.getActiveWords().map((w) => w.id)).toEqual(['m1', 'h1']);

    // Refuses to turn off a tier if remaining tiers have 0 enabled words
    expect(manager.setWordEnabled('h1', false).ok).toBe(true);
    expect(manager.toggleTier('medium').ok).toBe(false);
    expect(manager.getEnabledTiers()).toEqual(['medium', 'hard']);

    // setEnabledTiers dedupes and orders canonically, and rejects empty sets
    expect(manager.setEnabledTiers([]).ok).toBe(false);
    expect(manager.setEnabledTiers(['hard', 'easy', 'hard']).ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['easy', 'hard']);
    expect(manager.getDifficultyFilter()).toBe('all');

    // Backwards-compatible setDifficultyFilter keeps enabledTiers synced
    expect(manager.setDifficultyFilter('easy').ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['easy']);
    expect(manager.setDifficultyFilter('all').ok).toBe(true);
    expect(manager.getEnabledTiers()).toEqual(['easy', 'medium', 'hard']);

    // Refuses toggling on a tier with 0 words in the list
    const noMedium = new WordManager([
      {
        id: 'only-e',
        word: 'sun',
        hint: 'Bright',
        sentence: 'The sun shines.',
        difficulty: 'easy',
        emoji: '☀️',
      },
      {
        id: 'only-h',
        word: 'astronaut',
        hint: 'Space traveler',
        sentence: 'The astronaut waved.',
        difficulty: 'hard',
        emoji: '🧑‍🚀',
      },
    ]);
    expect(noMedium.setEnabledTiers(['medium']).ok).toBe(false);
    expect(noMedium.setEnabledTiers(['easy']).ok).toBe(true);
    expect(noMedium.toggleTier('medium').ok).toBe(false);
    expect(noMedium.getEnabledTiers()).toEqual(['easy']);
    expect(noMedium.toggleTier('hard').ok).toBe(true);
    expect(noMedium.getEnabledTiers()).toEqual(['easy', 'hard']);

    // Removing the only word of a selected tier falls back cleanly
    expect(noMedium.setEnabledTiers(['hard']).ok).toBe(true);
    expect(noMedium.removeWord('only-h')).toEqual({ ok: true });
    expect(noMedium.getEnabledTiers()).toEqual(['easy']);
    expect(noMedium.getActiveWords().map((w) => w.id)).toEqual(['only-e']);

    // resetToStarterWords resets enabledTiers back to all 3 tiers
    noMedium.resetToStarterWords();
    expect(noMedium.getEnabledTiers()).toEqual(['easy', 'medium', 'hard']);
  });
});
