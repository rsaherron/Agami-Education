import { DEFAULT_SPEECH_SETTINGS } from '@agami/audio';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MATH_CONFIG, type MathMachineConfig } from '../curriculum/mathTypes';
import {
  CONFIG_STORE,
  DB_NAME,
  PersistenceStore,
  SETTINGS_STORE,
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

describe('Math Machine PersistenceStore', () => {
  it('falls back to memory-fallback when indexedDB is missing or throws SecurityError', async () => {
    const noIdb = new PersistenceStore({ indexedDB: null });
    expect(await noIdb.init()).toBe('memory-fallback');
    expect(noIdb.isPersistent()).toBe(false);

    expect(await noIdb.saveConfigState({ ...DEFAULT_MATH_CONFIG, maxCeiling: 50 })).toBe(
      false,
    );
    const loaded = await noIdb.loadConfigState();
    expect(loaded?.config.maxCeiling).toBe(50);

    const throwingIdb = {
      open() {
        throw new Error('SecurityError: blocked in iframe');
      },
    } as unknown as IDBFactory;

    const restricted = new PersistenceStore({ indexedDB: throwingIdb });
    expect(await restricted.init()).toBe('memory-fallback');
    expect(restricted.isPersistent()).toBe(false);
  });

  it('persists MathMachineConfig and app settings to agami-math-machine-db', async () => {
    const { factory, openedNames } = createFakeIndexedDB();
    const store = new PersistenceStore({ indexedDB: factory });

    expect(DB_NAME).toBe('agami-math-machine-db');
    expect(await store.init()).toBe('indexeddb');
    expect(openedNames).toEqual(['agami-math-machine-db']);
    expect(store.isPersistent()).toBe(true);

    const customConfig: MathMachineConfig = {
      operations: ['×', '÷'],
      missingSlots: ['number', 'sign'],
      maxCeiling: 100,
      allowNegatives: true,
      roundLength: 20,
      orientationMode: 'vertical',
      lockMainControls: true,
    };

    expect(await store.saveConfigState(customConfig)).toBe(true);
    expect(
      await store.saveAppSettings(
        { ...DEFAULT_SPEECH_SETTINGS, rate: 0.9, pitch: 1.05, voiceURI: 'aria' },
        true,
      ),
    ).toBe(true);

    store.close();
    const reloaded = new PersistenceStore({ indexedDB: factory });
    expect(await reloaded.init()).toBe('indexeddb');

    const loadedConfig = await reloaded.loadConfigState();
    expect(loadedConfig?.config).toEqual(customConfig);

    const loadedSettings = await reloaded.loadAppSettings();
    expect(loadedSettings?.muted).toBe(true);
    expect(loadedSettings?.speech.rate).toBe(0.9);
    expect(loadedSettings?.speech.voiceURI).toBe('aria');

    expect(await reloaded.clearAll()).toBe(true);
    expect(await reloaded.loadConfigState()).toBeNull();
    expect(await reloaded.loadAppSettings()).toBeNull();
    expect(CONFIG_STORE).toBe('config');
    expect(SETTINGS_STORE).toBe('settings');
  });
});
