import { describe, expect, it } from 'vitest';
import { IndexedDbClient } from './indexedDbClient';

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

describe('IndexedDbClient', () => {
  it('falls back to memory-fallback when indexedDB is null or throws SecurityError', async () => {
    const noIdb = new IndexedDbClient({
      dbName: 'test-db',
      dbVersion: 1,
      storeNames: ['items'],
      indexedDB: null,
    });
    expect(await noIdb.init()).toBe('memory-fallback');
    expect(noIdb.getMode()).toBe('memory-fallback');
    expect(noIdb.isPersistent()).toBe(false);
    expect(await noIdb.writeRecord('items', { id: 'a', val: 1 })).toBe(false);
    expect(await noIdb.readRecord('items', 'a')).toBeNull();
    expect(await noIdb.clearAllStores()).toBe(false);

    const throwingIdb = {
      open() {
        throw new Error('SecurityError: blocked in iframe');
      },
    } as unknown as IDBFactory;

    const restricted = new IndexedDbClient({
      dbName: 'test-db',
      dbVersion: 1,
      storeNames: ['items'],
      indexedDB: throwingIdb,
    });
    expect(await restricted.init()).toBe('memory-fallback');
    expect(restricted.isPersistent()).toBe(false);
  });

  it('creates stores, writes, reads, reloads, and clears records', async () => {
    const { factory, openedNames } = createFakeIndexedDB();
    const client = new IndexedDbClient({
      dbName: 'agami-shared-test',
      dbVersion: 1,
      storeNames: ['config', 'settings'],
      indexedDB: factory,
    });

    expect(await client.init()).toBe('indexeddb');
    expect(openedNames).toEqual(['agami-shared-test']);
    expect(client.isPersistent()).toBe(true);

    expect(await client.writeRecord('config', { id: 'active', cap: 20 })).toBe(true);
    expect(await client.writeRecord('settings', { id: 'app', muted: false })).toBe(true);

    client.close();
    expect(client.isPersistent()).toBe(false);

    const reopened = new IndexedDbClient({
      dbName: 'agami-shared-test',
      dbVersion: 1,
      storeNames: ['config', 'settings'],
      indexedDB: factory,
    });
    expect(await reopened.init()).toBe('indexeddb');
    expect(await reopened.readRecord<{ id: string; cap: number }>('config', 'active')).toEqual({
      id: 'active',
      cap: 20,
    });
    expect(await reopened.readRecord<{ id: string; muted: boolean }>('settings', 'app')).toEqual({
      id: 'app',
      muted: false,
    });

    expect(await reopened.clearAllStores()).toBe(true);
    expect(await reopened.readRecord('config', 'active')).toBeNull();
    expect(await reopened.readRecord('settings', 'app')).toBeNull();
  });
});
