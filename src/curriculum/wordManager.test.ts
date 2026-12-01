import { describe, expect, it, vi } from 'vitest';
import { STARTER_WORDS } from './wordList';
import { WordManager } from './wordManager';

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

  it('accepts contractions with apostrophes and ensures all starter words are valid and unique', () => {
    const manager = new WordManager(STARTER_WORDS);
    const words = manager.getAllWords();
    expect(words.length).toBe(104);

    const uniqueWords = new Set(words.map((w) => w.word));
    expect(uniqueWords.size).toBe(words.length);

    const customContraction = manager.addWord({
      word: "can't",
      difficulty: 'medium',
      sentence: "I can't wait for recess.",
    });
    expect(customContraction.ok).toBe(true);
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
});
