import type { SpeechSettings } from '@agami/audio';
import { IndexedDbClient, type StorageBackendMode } from '@agami/storage';
import type { RoundLength } from '../curriculum/spellingEngine';
import type { DifficultyTier, WordEntry } from '../curriculum/wordList';
import type { DifficultyFilter } from '../curriculum/wordManager';

export const DB_NAME = 'agami-spelling-bee-db';
export const DB_VERSION = 1;
export const WORD_LISTS_STORE = 'wordLists';
export const SETTINGS_STORE = 'settings';
export const ACTIVE_WORD_LIST_KEY = 'active';
export const APP_SETTINGS_KEY = 'app';

export interface PersistedWordState {
  id: typeof ACTIVE_WORD_LIST_KEY;
  words: WordEntry[];
  difficultyFilter: DifficultyFilter;
  enabledTiers?: DifficultyTier[];
  updatedAt: string;
}

export interface PersistedAppSettings {
  id: typeof APP_SETTINGS_KEY;
  speech: SpeechSettings;
  muted: boolean;
  roundLength?: RoundLength;
  updatedAt: string;
}

export type { StorageBackendMode };

export interface PersistenceStoreDeps {
  indexedDB?: IDBFactory | null;
  dbName?: string;
}

/**
 * Persists teacher word lists and app/speech settings to IndexedDB,
 * falling back cleanly to in-memory storage if third-party iframe storage is blocked.
 */
export class PersistenceStore {
  private readonly client: IndexedDbClient;
  private memoryWordState: PersistedWordState | null = null;
  private memoryAppSettings: PersistedAppSettings | null = null;

  constructor(deps: PersistenceStoreDeps = {}) {
    this.client = new IndexedDbClient({
      dbName: deps.dbName ?? DB_NAME,
      dbVersion: DB_VERSION,
      storeNames: [WORD_LISTS_STORE, SETTINGS_STORE],
      indexedDB: deps.indexedDB,
    });
  }

  public getMode(): StorageBackendMode {
    return this.client.getMode();
  }

  public isPersistent(): boolean {
    return this.client.isPersistent();
  }

  public async init(): Promise<StorageBackendMode> {
    return this.client.init();
  }

  public async loadWordState(): Promise<PersistedWordState | null> {
    if (!this.isPersistent()) {
      return this.memoryWordState
        ? {
            ...this.memoryWordState,
            words: this.memoryWordState.words.map((w) => ({ ...w })),
            ...(this.memoryWordState.enabledTiers
              ? { enabledTiers: [...this.memoryWordState.enabledTiers] }
              : {}),
          }
        : null;
    }

    const record = await this.client.readRecord<PersistedWordState>(
      WORD_LISTS_STORE,
      ACTIVE_WORD_LIST_KEY,
    );
    if (!record || !Array.isArray(record.words) || record.words.length === 0) {
      return null;
    }
    return record;
  }

  public async saveWordState(
    words: readonly WordEntry[],
    difficultyFilter: DifficultyFilter,
    enabledTiers?: readonly DifficultyTier[],
  ): Promise<boolean> {
    const payload: PersistedWordState = {
      id: ACTIVE_WORD_LIST_KEY,
      words: words.map((w) => ({ ...w })),
      difficultyFilter,
      ...(enabledTiers !== undefined ? { enabledTiers: [...enabledTiers] } : {}),
      updatedAt: new Date().toISOString(),
    };
    this.memoryWordState = payload;

    if (!this.isPersistent()) {
      return false;
    }
    return this.client.writeRecord(WORD_LISTS_STORE, payload);
  }

  public async loadAppSettings(): Promise<PersistedAppSettings | null> {
    if (!this.isPersistent()) {
      return this.memoryAppSettings
        ? {
            ...this.memoryAppSettings,
            speech: { ...this.memoryAppSettings.speech },
          }
        : null;
    }

    const record = await this.client.readRecord<PersistedAppSettings>(
      SETTINGS_STORE,
      APP_SETTINGS_KEY,
    );
    if (!record || !record.speech) {
      return null;
    }
    this.memoryAppSettings = {
      ...record,
      speech: { ...record.speech },
    };
    return record;
  }

  public async saveAppSettings(
    speech: SpeechSettings,
    muted: boolean,
    roundLength?: RoundLength,
  ): Promise<boolean> {
    const resolvedRoundLength =
      roundLength !== undefined
        ? roundLength
        : this.memoryAppSettings?.roundLength;
    const payload: PersistedAppSettings = {
      id: APP_SETTINGS_KEY,
      speech: { ...speech },
      muted,
      ...(resolvedRoundLength !== undefined
        ? { roundLength: resolvedRoundLength }
        : {}),
      updatedAt: new Date().toISOString(),
    };
    this.memoryAppSettings = payload;

    if (!this.isPersistent()) {
      return false;
    }
    return this.client.writeRecord(SETTINGS_STORE, payload);
  }

  public async clearAll(): Promise<boolean> {
    this.memoryWordState = null;
    this.memoryAppSettings = null;
    return this.client.clearAllStores();
  }

  public close(): void {
    this.client.close();
  }
}
