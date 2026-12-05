import { describe, expect, it } from 'vitest';
import { DEFAULT_SPEECH_SETTINGS } from '@agami/audio';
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

  it('persists and reloads roundLength across IndexedDB and memory fallback while keeping 2-arg saves backwards compatible', async () => {
    const { factory: fakeIdb } = createFakeIndexedDB();
    const store = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await store.init()).toBe('indexeddb');

    // Legacy 2-argument save omits roundLength cleanly
    expect(await store.saveAppSettings(DEFAULT_SPEECH_SETTINGS, false)).toBe(true);
    let loaded = await store.loadAppSettings();
    expect(loaded?.roundLength).toBeUndefined();

    // Save with numeric roundLength and reload from a new PersistenceStore instance
    expect(await store.saveAppSettings(DEFAULT_SPEECH_SETTINGS, false, 20)).toBe(true);
    store.close();

    const reloaded = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await reloaded.init()).toBe('indexeddb');
    loaded = await reloaded.loadAppSettings();
    expect(loaded?.roundLength).toBe(20);

    // Subsequent 2-argument save preserves previously loaded roundLength
    expect(await reloaded.saveAppSettings(DEFAULT_SPEECH_SETTINGS, true)).toBe(true);
    loaded = await reloaded.loadAppSettings();
    expect(loaded?.muted).toBe(true);
    expect(loaded?.roundLength).toBe(20);

    // Updating to 'all' persists cleanly
    expect(await reloaded.saveAppSettings(DEFAULT_SPEECH_SETTINGS, true, 'all')).toBe(true);
    reloaded.close();

    const reloadedAll = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await reloadedAll.init()).toBe('indexeddb');
    loaded = await reloadedAll.loadAppSettings();
    expect(loaded?.roundLength).toBe('all');

    // Memory fallback mode also retains roundLength
    const memStore = new PersistenceStore({ indexedDB: null });
    expect(await memStore.init()).toBe('memory-fallback');
    expect(await memStore.saveAppSettings(DEFAULT_SPEECH_SETTINGS, false, 5)).toBe(false);
    expect((await memStore.loadAppSettings())?.roundLength).toBe(5);
  });

  it('persists and reloads enabledTiers in word state while keeping 2-arg saves backwards compatible', async () => {
    const { factory: fakeIdb } = createFakeIndexedDB();
    const store = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await store.init()).toBe('indexeddb');

    const sampleWords = STARTER_WORDS.slice(0, 4);

    // 2-arg save omits enabledTiers cleanly
    expect(await store.saveWordState(sampleWords, 'easy')).toBe(true);
    let loaded = await store.loadWordState();
    expect(loaded?.difficultyFilter).toBe('easy');
    expect(loaded?.enabledTiers).toBeUndefined();

    // 3-arg save persists enabledTiers across IndexedDB reload
    expect(
      await store.saveWordState(sampleWords, 'all', ['easy', 'medium']),
    ).toBe(true);
    store.close();

    const reloaded = new PersistenceStore({ indexedDB: fakeIdb });
    expect(await reloaded.init()).toBe('indexeddb');
    loaded = await reloaded.loadWordState();
    expect(loaded?.difficultyFilter).toBe('all');
    expect(loaded?.enabledTiers).toEqual(['easy', 'medium']);

    // Memory fallback mode also stores and clones enabledTiers
    const memStore = new PersistenceStore({ indexedDB: null });
    expect(await memStore.init()).toBe('memory-fallback');
    expect(
      await memStore.saveWordState(sampleWords, 'all', ['medium', 'hard']),
    ).toBe(false);
    const memLoaded = await memStore.loadWordState();
    expect(memLoaded?.enabledTiers).toEqual(['medium', 'hard']);
    memLoaded?.enabledTiers?.push('easy');
    expect((await memStore.loadWordState())?.enabledTiers).toEqual([
      'medium',
      'hard',
    ]);
  });
});
