import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEECH_SETTINGS } from '../audio/speechService';
import { STARTER_WORDS } from '../curriculum/wordList';
import {
  DB_NAME,
  PersistenceStore,
  SETTINGS_STORE,
  WORD_LISTS_STORE,
} from './persistenceStore';

interface FakeRequest<T = unknown> {
  result: T;
  error: DOMException | null;
  onsuccess: ((ev: Event) => void) | null;
  onerror: ((ev: Event) => void) | null;
  onupgradeneeded?: ((ev: IDBVersionChangeEvent) => void) | null;
  onblocked?: ((ev: Event) => void) | null;
}

function createFakeIndexedDB(): { factory: IDBFactory; openedNames: string[] } {
  const stores = new Map<string, Map<string, unknown>>();
  const openedNames: string[] = [];

  const db = {
    objectStoreNames: {
      contains: (name: string) => stores.has(name),
    },
    createObjectStore(name: string) {
      if (!stores.has(name)) {
        stores.set(name, new Map());
      }
      return {};
    },
    transaction(storeName: string) {
      const backing = stores.get(storeName);
      if (!backing) {
        throw new Error(`Missing store ${storeName}`);
      }
      const tx: {
        oncomplete: ((ev: Event) => void) | null;
        onerror: ((ev: Event) => void) | null;
        objectStore: () => unknown;
      } = {
        oncomplete: null,
        onerror: null,
        objectStore() {
          return {
            get(key: string) {
              const req: FakeRequest = {
                result: backing.get(key),
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => req.onsuccess?.(new Event('success')));
              return req;
            },
            put(value: { id: string }) {
              backing.set(value.id, structuredClone(value));
              const req: FakeRequest = {
                result: value.id,
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => {
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              });
              return req;
            },
            clear() {
              backing.clear();
              const req: FakeRequest = {
                result: undefined,
                error: null,
                onsuccess: null,
                onerror: null,
              };
              queueMicrotask(() => {
                req.onsuccess?.(new Event('success'));
                tx.oncomplete?.(new Event('complete'));
              });
              return req;
            },
          };
        },
      };
      return tx;
    },
    close() {
      // no-op
    },
  };

  const factory = {
    open(name: string) {
      openedNames.push(name);
      const req: FakeRequest<typeof db> = {
        result: db,
        error: null,
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
      };
      queueMicrotask(() => {
        if (stores.size === 0) {
          req.onupgradeneeded?.({} as IDBVersionChangeEvent);
        }
        req.onsuccess?.(new Event('success'));
      });
      return req as unknown as IDBOpenDBRequest;
    },
  } as unknown as IDBFactory;

  return { factory, openedNames };
}

describe('PersistenceStore', () => {
  it('falls back to memory-fallback when indexedDB is missing or throws SecurityError', async () => {
    const noIdb = new PersistenceStore({ indexedDB: null });
    expect(await noIdb.init()).toBe('memory-fallback');
    expect(noIdb.isPersistent()).toBe(false);

    expect(await noIdb.saveWordState(STARTER_WORDS.slice(0, 2), 'easy')).toBe(false);
    const memWords = await noIdb.loadWordState();
    expect(memWords?.words).toHaveLength(2);
    expect(memWords?.difficultyFilter).toBe('easy');

    const throwingIdb = {
      open() {
        throw new Error('SecurityError: storage disabled in iframe');
      },
    } as unknown as IDBFactory;

    const restricted = new PersistenceStore({ indexedDB: throwingIdb });
    expect(await restricted.init()).toBe('memory-fallback');
    expect(restricted.isPersistent()).toBe(false);
  });

  it('creates object stores and persists word lists and app settings to IndexedDB', async () => {
    const { factory: fakeIdb, openedNames } = createFakeIndexedDB();
    const store = new PersistenceStore({ indexedDB: fakeIdb });

    expect(DB_NAME).toBe('agami-spelling-bee-db');
    expect(await store.init()).toBe('indexeddb');
    expect(openedNames).toEqual(['agami-spelling-bee-db']);
    expect(store.isPersistent()).toBe(true);

    const sampleWords = STARTER_WORDS.slice(0, 3).map((w, idx) => ({
      ...w,
      enabled: idx !== 1,
    }));

    expect(await store.saveWordState(sampleWords, 'medium')).toBe(true);
    expect(
      await store.saveAppSettings(
        { ...DEFAULT_SPEECH_SETTINGS, rate: 0.9, pitch: 1.1, voiceURI: 'aria' },
        true,
      ),
    ).toBe(true);

    // Re-open with the same underlying IndexedDB instance to verify reload persistence
    store.close();
    const reloaded = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await reloaded.init()).toBe('indexeddb');

    const loadedWords = await reloaded.loadWordState();
    expect(loadedWords?.difficultyFilter).toBe('medium');
    expect(loadedWords?.words.map((w) => w.word)).toEqual(
      sampleWords.map((w) => w.word),
    );
    expect(loadedWords?.words[1].enabled).toBe(false);

    const loadedSettings = await reloaded.loadAppSettings();
    expect(loadedSettings?.muted).toBe(true);
    expect(loadedSettings?.speech.rate).toBe(0.9);
    expect(loadedSettings?.speech.voiceURI).toBe('aria');

    expect(await reloaded.clearAll()).toBe(true);
    expect(await reloaded.loadWordState()).toBeNull();
    expect(await reloaded.loadAppSettings()).toBeNull();

    // Ensure store names constants are used cleanly
    expect(WORD_LISTS_STORE).toBe('wordLists');
    expect(SETTINGS_STORE).toBe('settings');
  });
});
