import { STARTER_WORDS, type DifficultyTier, type WordEntry } from './wordList';

export type DifficultyFilter = 'all' | DifficultyTier;

export const ALL_DIFFICULTIES: readonly DifficultyTier[] = [
  'easy',
  'medium',
  'hard',
];

export interface WordDraft {
  word: string;
  hint?: string;
  sentence?: string;
  difficulty?: DifficultyTier;
  emoji?: string;
  iconId?: string;
  enabled?: boolean;
}

export interface WordExportPayload {
  version: 1;
  exportedAt: string;
  words: WordEntry[];
}

export type WordMutationResult =
  | { ok: true; entry: WordEntry }
  | { ok: false; error: string };

export type WordRemoveResult =
  | { ok: true }
  | { ok: false; error: string };

export type WordImportResult =
  | { ok: true; count: number; words: WordEntry[] }
  | { ok: false; error: string };

export type FilterChangeResult =
  | { ok: true; words: WordEntry[] }
  | { ok: false; error: string };

const VALID_DIFFICULTIES: ReadonlySet<DifficultyTier> = new Set(
  ALL_DIFFICULTIES,
);

function isDifficultyTier(value: unknown): value is DifficultyTier {
  return typeof value === 'string' && VALID_DIFFICULTIES.has(value as DifficultyTier);
}

function canonicalizeTiers(tiers: readonly DifficultyTier[]): DifficultyTier[] {
  const unique = new Set<DifficultyTier>();
  for (const tier of tiers) {
    if (isDifficultyTier(tier)) {
      unique.add(tier);
    }
  }
  return ALL_DIFFICULTIES.filter((tier) => unique.has(tier));
}

function createWordId(word: string, existingIds: ReadonlySet<string>): string {
  const base = `custom-${word}`;
  if (!existingIds.has(base)) {
    return base;
  }
  let suffix = 2;
  while (existingIds.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}

export function isLegacySpoilerHint(hint: string, word: string): boolean {
  const trimmedHint = hint.trim().toLowerCase();
  const trimmedWord = word.trim().toLowerCase();
  if (!trimmedHint || !trimmedWord) {
    return false;
  }
  return trimmedHint === `spell the word "${trimmedWord}".`;
}

export function normalizeWordDraft(
  draft: WordDraft,
  id: string,
): { ok: true; entry: WordEntry } | { ok: false; error: string } {
  const cleanWord = draft.word.trim().toLowerCase();
  if (!cleanWord) {
    return { ok: false, error: 'Word is required.' };
  }
  if (!/^[a-z']+$/.test(cleanWord) || !/[a-z]/.test(cleanWord)) {
    return { ok: false, error: 'Word must contain only letters A–Z (and optional apostrophe).' };
  }
  if (cleanWord.length > 20) {
    return { ok: false, error: 'Word must be 20 letters or fewer.' };
  }

  const difficulty: DifficultyTier = isDifficultyTier(draft.difficulty)
    ? draft.difficulty
    : cleanWord.length <= 4
      ? 'easy'
      : cleanWord.length <= 6
        ? 'medium'
        : 'hard';

  const rawHint = draft.hint?.trim() || '';
  const cleanHint = isLegacySpoilerHint(rawHint, cleanWord) ? '' : rawHint;
  const cleanSentence = draft.sentence?.trim() || '';
  const cleanEmoji = draft.emoji?.trim() || '📝';

  return {
    ok: true,
    entry: {
      id,
      word: cleanWord,
      hint: cleanHint,
      sentence: cleanSentence,
      difficulty,
      emoji: cleanEmoji,
      enabled: draft.enabled !== false,
      ...(draft.iconId?.trim() ? { iconId: draft.iconId.trim() } : {}),
    },
  };
}

/**
 * Manages teacher-editable word lists, difficulty filtering, and JSON import/export
 * independently of any UI or rendering framework.
 */
export class WordManager {
  private words: WordEntry[];
  private filter: DifficultyFilter = 'all';
  private enabledTiers: DifficultyTier[] = [...ALL_DIFFICULTIES];
  private listeners = new Set<() => void>();

  constructor(initialWords: readonly WordEntry[] = STARTER_WORDS) {
    if (initialWords.length === 0) {
      throw new Error('WordManager requires at least one initial word.');
    }
    this.words = initialWords.map((w) => ({ ...w }));
  }

  public getAllWords(): WordEntry[] {
    return this.words.map((w) => ({ ...w }));
  }

  public getDifficultyFilter(): DifficultyFilter {
    return this.filter;
  }

  public getEnabledTiers(): DifficultyTier[] {
    return [...this.enabledTiers];
  }

  public getWordsForFilter(filter: DifficultyFilter): WordEntry[] {
    if (filter === 'all') {
      return this.getAllWords();
    }
    return this.words
      .filter((w) => w.difficulty === filter)
      .map((w) => ({ ...w }));
  }

  public getWordsForTiers(tiers: readonly DifficultyTier[]): WordEntry[] {
    const tierSet = new Set(canonicalizeTiers(tiers));
    return this.words
      .filter((w) => tierSet.has(w.difficulty))
      .map((w) => ({ ...w }));
  }

  public isWordEnabled(entry: Pick<WordEntry, 'enabled'>): boolean {
    return entry.enabled !== false;
  }

  public getEnabledWords(filter: DifficultyFilter = this.filter): WordEntry[] {
    return this.getWordsForFilter(filter).filter((w) => this.isWordEnabled(w));
  }

  public getEnabledWordsForTiers(
    tiers: readonly DifficultyTier[] = this.enabledTiers,
  ): WordEntry[] {
    return this.getWordsForTiers(tiers).filter((w) => this.isWordEnabled(w));
  }

  public getActiveWords(): WordEntry[] {
    return this.getEnabledWordsForTiers(this.enabledTiers);
  }

  public setWordEnabled(id: string, enabled: boolean): WordMutationResult {
    const entry = this.words.find((w) => w.id === id);
    if (!entry) {
      return { ok: false, error: 'Word not found.' };
    }
    entry.enabled = enabled;
    this.notify();
    return { ok: true, entry: { ...entry } };
  }

  public toggleAllEnabled(filter: DifficultyFilter = this.filter): boolean {
    const targetWords =
      filter === 'all'
        ? this.words
        : this.words.filter((w) => w.difficulty === filter);
    const allCurrentlyEnabled =
      targetWords.length > 0 && targetWords.every((w) => this.isWordEnabled(w));
    const nextEnabled = !allCurrentlyEnabled;

    for (const w of targetWords) {
      w.enabled = nextEnabled;
    }
    this.notify();
    return nextEnabled;
  }

  public setDifficultyFilter(filter: DifficultyFilter): FilterChangeResult {
    const matching = this.getWordsForFilter(filter);
    if (matching.length === 0) {
      return {
        ok: false,
        error: `No words in the "${filter}" tier yet.`,
      };
    }
    this.filter = filter;
    this.enabledTiers = filter === 'all' ? [...ALL_DIFFICULTIES] : [filter];
    this.notify();
    return { ok: true, words: matching };
  }

  public setEnabledTiers(tiers: readonly DifficultyTier[]): FilterChangeResult {
    const canonical = canonicalizeTiers(tiers);
    if (canonical.length === 0) {
      return {
        ok: false,
        error: 'At least one difficulty tier must be selected.',
      };
    }
    const matching = this.getWordsForTiers(canonical);
    if (matching.length === 0) {
      return {
        ok: false,
        error: `No words in the selected tier(s) (${canonical.join(', ')}).`,
      };
    }
    this.enabledTiers = canonical;
    this.filter = canonical.length === 1 ? canonical[0] : 'all';
    this.notify();
    return { ok: true, words: matching };
  }

  public toggleTier(tier: DifficultyTier): FilterChangeResult {
    const isCurrentlyEnabled = this.enabledTiers.includes(tier);
    if (isCurrentlyEnabled) {
      const remaining = this.enabledTiers.filter((t) => t !== tier);
      if (remaining.length === 0) {
        return {
          ok: false,
          error: 'At least one difficulty tier must remain enabled.',
        };
      }
      const remainingEnabled = this.getEnabledWordsForTiers(remaining);
      if (remainingEnabled.length === 0) {
        return {
          ok: false,
          error: 'Cannot disable this tier because no enabled words remain in the other selected tiers.',
        };
      }
      this.enabledTiers = remaining;
      this.filter = remaining.length === 1 ? remaining[0] : 'all';
      this.notify();
      return { ok: true, words: remainingEnabled };
    }

    const tierWords = this.getWordsForTiers([tier]);
    if (tierWords.length === 0) {
      return {
        ok: false,
        error: `No words in the "${tier}" tier yet.`,
      };
    }
    const nextTiers = canonicalizeTiers([...this.enabledTiers, tier]);
    this.enabledTiers = nextTiers;
    this.filter = nextTiers.length === 1 ? nextTiers[0] : 'all';
    this.notify();
    return { ok: true, words: this.getEnabledWordsForTiers(nextTiers) };
  }

  public addWord(draft: WordDraft): WordMutationResult {
    const existingIds = new Set(this.words.map((w) => w.id));
    const normalized = normalizeWordDraft(
      draft,
      createWordId(draft.word.trim().toLowerCase(), existingIds),
    );
    if (!normalized.ok) {
      return normalized;
    }

    const duplicate = this.words.some((w) => w.word === normalized.entry.word);
    if (duplicate) {
      return {
        ok: false,
        error: `"${normalized.entry.word}" is already in the word list.`,
      };
    }

    this.words.push(normalized.entry);
    this.notify();
    return { ok: true, entry: { ...normalized.entry } };
  }

  public updateWord(id: string, draft: WordDraft): WordMutationResult {
    const index = this.words.findIndex((w) => w.id === id);
    if (index === -1) {
      return { ok: false, error: 'Word not found.' };
    }

    const normalized = normalizeWordDraft(
      { enabled: this.words[index].enabled, ...draft },
      id,
    );
    if (!normalized.ok) {
      return normalized;
    }

    const duplicate = this.words.some(
      (w, idx) => idx !== index && w.word === normalized.entry.word,
    );
    if (duplicate) {
      return {
        ok: false,
        error: `Another entry already uses "${normalized.entry.word}".`,
      };
    }

    this.words[index] = normalized.entry;
    this.ensureNonEmptyFilter();
    this.notify();
    return { ok: true, entry: { ...normalized.entry } };
  }

  public removeWord(id: string): WordRemoveResult {
    if (this.words.length <= 1) {
      return {
        ok: false,
        error: 'At least one word must remain in the list.',
      };
    }

    const index = this.words.findIndex((w) => w.id === id);
    if (index === -1) {
      return { ok: false, error: 'Word not found.' };
    }

    this.words.splice(index, 1);
    this.ensureNonEmptyFilter();
    this.notify();
    return { ok: true };
  }

  public replaceWords(words: readonly WordEntry[]): void {
    if (words.length === 0) {
      throw new Error('Cannot replace word list with an empty array.');
    }
    this.words = words.map((w) => ({
      ...w,
      hint: isLegacySpoilerHint(w.hint ?? '', w.word) ? '' : (w.hint ?? ''),
    }));
    this.ensureNonEmptyFilter();
    this.notify();
  }

  public resetToStarterWords(): void {
    this.filter = 'all';
    this.enabledTiers = [...ALL_DIFFICULTIES];
    this.words = STARTER_WORDS.map((w) => ({ ...w }));
    this.notify();
  }

  public exportToJson(): string {
    const payload: WordExportPayload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      words: this.getAllWords(),
    };
    return JSON.stringify(payload, null, 2);
  }

  public importFromJson(jsonText: string): WordImportResult {
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      return { ok: false, error: 'Invalid JSON file.' };
    }

    const rawList = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          Array.isArray((parsed as { words?: unknown }).words)
        ? (parsed as { words: unknown[] }).words
        : null;

    if (!rawList || rawList.length === 0) {
      return {
        ok: false,
        error: 'JSON must contain a non-empty "words" array.',
      };
    }

    const imported: WordEntry[] = [];
    const seenWords = new Set<string>();
    const seenIds = new Set<string>();

    for (let i = 0; i < rawList.length; i += 1) {
      const item = rawList[i];
      if (typeof item !== 'object' || item === null) {
        return { ok: false, error: `Entry #${i + 1} is not a valid object.` };
      }

      const raw = item as Record<string, unknown>;
      const rawWord = typeof raw.word === 'string' ? raw.word : '';
      const rawId =
        typeof raw.id === 'string' && raw.id.trim()
          ? raw.id.trim()
          : createWordId(rawWord.trim().toLowerCase() || `item-${i + 1}`, seenIds);

      const normalized = normalizeWordDraft(
        {
          word: rawWord,
          hint: typeof raw.hint === 'string' ? raw.hint : undefined,
          sentence: typeof raw.sentence === 'string' ? raw.sentence : undefined,
          difficulty: isDifficultyTier(raw.difficulty) ? raw.difficulty : undefined,
          emoji: typeof raw.emoji === 'string' ? raw.emoji : undefined,
          iconId: typeof raw.iconId === 'string' ? raw.iconId : undefined,
          enabled: typeof raw.enabled === 'boolean' ? raw.enabled : undefined,
        },
        seenIds.has(rawId) ? createWordId(rawWord.trim().toLowerCase(), seenIds) : rawId,
      );

      if (!normalized.ok) {
        return {
          ok: false,
          error: `Entry #${i + 1}: ${normalized.error}`,
        };
      }

      if (seenWords.has(normalized.entry.word)) {
        return {
          ok: false,
          error: `Duplicate word "${normalized.entry.word}" in imported JSON.`,
        };
      }

      seenWords.add(normalized.entry.word);
      seenIds.add(normalized.entry.id);
      imported.push(normalized.entry);
    }

    this.filter = 'all';
    this.enabledTiers = [...ALL_DIFFICULTIES];
    this.words = imported;
    this.notify();
    return {
      ok: true,
      count: imported.length,
      words: this.getAllWords(),
    };
  }

  public onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private ensureNonEmptyFilter(): void {
    if (this.filter !== 'all' && this.getWordsForFilter(this.filter).length === 0) {
      this.filter = 'all';
    }
    const presentTiers = ALL_DIFFICULTIES.filter((tier) =>
      this.words.some((w) => w.difficulty === tier),
    );
    const remaining = this.enabledTiers.filter((tier) =>
      presentTiers.includes(tier),
    );
    if (remaining.length > 0) {
      this.enabledTiers = remaining;
    } else {
      this.enabledTiers =
        presentTiers.length > 0 ? presentTiers : [...ALL_DIFFICULTIES];
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
