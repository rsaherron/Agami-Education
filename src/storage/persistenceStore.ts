import type { SpeechSettings } from '../audio/speechService';
import type { WordEntry } from '../curriculum/wordList';
import type { DifficultyFilter } from '../curriculum/wordManager';

export const DB_NAME = 'spelling-hello-world-db';
export const DB_VERSION = 1;
export const WORD_LISTS_STORE = 'wordLists';
export const SETTINGS_STORE = 'settings';
export const ACTIVE_WORD_LIST_KEY = 'active';
export const APP_SETTINGS_KEY = 'app';

export interface PersistedWordState {
  id: typeof ACTIVE_WORD_LIST_KEY;
  words: WordEntry[];
  difficultyFilter: DifficultyFilter;
  updatedAt: string;
}

export interface PersistedAppSettings {
  id: typeof APP_SETTINGS_KEY;
  speech: SpeechSettings;
  muted: boolean;
  updatedAt: string;
}

export type StorageBackendMode = 'indexeddb' | 'memory-fallback';

export interface PersistenceStoreDeps {
  indexedDB?: IDBFactory | null;
  dbName?: string;
}

function getDefaultIndexedDB(): IDBFactory | null {
  try {
    if (typeof globalThis !== 'undefined' && 'indexedDB' in globalThis) {
      return globalThis.indexedDB ?? null;
    }
  } catch {
    // Accessing indexedDB in some sandboxed iframes throws SecurityError
  }
  return null;
}

/**
 * Persists teacher word lists and app/speech settings to IndexedDB,
 * falling back cleanly to in-memory storage if third-party iframe storage is blocked.
 */
export class PersistenceStore {
  private readonly idbFactory: IDBFactory | null;
  private readonly dbName: string;

  private db: IDBDatabase | null = null;
  private mode: StorageBackendMode = 'memory-fallback';
  private memoryWordState: PersistedWordState | null = null;
  private memoryAppSettings: PersistedAppSettings | null = null;

  constructor(deps: PersistenceStoreDeps = {}) {
    this.idbFactory =
      deps.indexedDB === undefined ? getDefaultIndexedDB() : deps.indexedDB;
    this.dbName = deps.dbName ?? DB_NAME;
  }

  public getMode(): StorageBackendMode {
    return this.mode;
  }

  public isPersistent(): boolean {
    return this.mode === 'indexeddb' && this.db !== null;
  }

  public async init(): Promise<StorageBackendMode> {
    if (!this.idbFactory) {
      this.mode = 'memory-fallback';
      return this.mode;
    }

    try {
      this.db = await this.openDatabase(this.idbFactory, this.dbName);
      this.mode = 'indexeddb';
    } catch {
      this.db = null;
      this.mode = 'memory-fallback';
    }
    return this.mode;
  }

  public async loadWordState(): Promise<PersistedWordState | null> {
    if (!this.isPersistent()) {
      return this.memoryWordState
        ? {
            ...this.memoryWordState,
            words: this.memoryWordState.words.map((w) => ({ ...w })),
          }
        : null;
    }

    const record = await this.readRecord<PersistedWordState>(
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
  ): Promise<boolean> {
    const payload: PersistedWordState = {
      id: ACTIVE_WORD_LIST_KEY,
      words: words.map((w) => ({ ...w })),
      difficultyFilter,
      updatedAt: new Date().toISOString(),
    };
    this.memoryWordState = payload;

    if (!this.isPersistent()) {
      return false;
    }
    return this.writeRecord(WORD_LISTS_STORE, payload);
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

    const record = await this.readRecord<PersistedAppSettings>(
      SETTINGS_STORE,
      APP_SETTINGS_KEY,
    );
    if (!record || !record.speech) {
      return null;
    }
    return record;
  }

  public async saveAppSettings(
    speech: SpeechSettings,
    muted: boolean,
  ): Promise<boolean> {
    const payload: PersistedAppSettings = {
      id: APP_SETTINGS_KEY,
      speech: { ...speech },
      muted,
      updatedAt: new Date().toISOString(),
    };
    this.memoryAppSettings = payload;

    if (!this.isPersistent()) {
      return false;
    }
    return this.writeRecord(SETTINGS_STORE, payload);
  }

  public async clearAll(): Promise<boolean> {
    this.memoryWordState = null;
    this.memoryAppSettings = null;
    if (!this.db) {
      return false;
    }

    try {
      await Promise.all([
        this.clearStore(WORD_LISTS_STORE),
        this.clearStore(SETTINGS_STORE),
      ]);
      return true;
    } catch {
      return false;
    }
  }

  public close(): void {
    if (this.db) {
      try {
        this.db.close();
      } catch {
        // Ignore close errors
      }
      this.db = null;
    }
  }

  private openDatabase(
    factory: IDBFactory,
    name: string,
  ): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(name, DB_VERSION);
      } catch (err) {
        reject(err);
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(WORD_LISTS_STORE)) {
          db.createObjectStore(WORD_LISTS_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
          db.createObjectStore(SETTINGS_STORE, { keyPath: 'id' });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error ?? new Error('Failed to open IndexedDB.'));
      };

      request.onblocked = () => {
        reject(new Error('IndexedDB open request was blocked.'));
      };
    });
  }

  private readRecord<T>(storeName: string, key: string): Promise<T | null> {
    const db = this.db;
    if (!db) {
      return Promise.resolve(null);
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.get(key);
        req.onsuccess = () => {
          resolve((req.result as T | undefined) ?? null);
        };
        req.onerror = () => {
          resolve(null);
        };
      } catch {
        resolve(null);
      }
    });
  }

  private writeRecord<T>(storeName: string, value: T): Promise<boolean> {
    const db = this.db;
    if (!db) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(value);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        req.onerror = () => resolve(false);
      } catch {
        resolve(false);
      }
    });
  }

  private clearStore(storeName: string): Promise<void> {
    const db = this.db;
    if (!db) {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        req.onerror = () => reject(req.error);
      } catch (err) {
        reject(err);
      }
    });
  }
}
