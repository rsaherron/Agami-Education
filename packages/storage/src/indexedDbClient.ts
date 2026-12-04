export type StorageBackendMode = 'indexeddb' | 'memory-fallback';

export interface IndexedDbClientOptions {
  dbName: string;
  dbVersion: number;
  storeNames: readonly string[];
  indexedDB?: IDBFactory | null;
}

export function getDefaultIndexedDB(): IDBFactory | null {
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
 * Reusable iframe-safe IndexedDB wrapper with graceful memory fallback.
 */
export class IndexedDbClient {
  private readonly idbFactory: IDBFactory | null;
  private readonly dbName: string;
  private readonly dbVersion: number;
  private readonly storeNames: readonly string[];

  private db: IDBDatabase | null = null;
  private mode: StorageBackendMode = 'memory-fallback';

  constructor(options: IndexedDbClientOptions) {
    this.idbFactory =
      options.indexedDB === undefined ? getDefaultIndexedDB() : options.indexedDB;
    this.dbName = options.dbName;
    this.dbVersion = options.dbVersion;
    this.storeNames = [...options.storeNames];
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
      this.db = await this.openDatabase(this.idbFactory);
      this.mode = 'indexeddb';
    } catch {
      this.db = null;
      this.mode = 'memory-fallback';
    }
    return this.mode;
  }

  public readRecord<T>(storeName: string, key: string): Promise<T | null> {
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

  public writeRecord<T>(storeName: string, value: T): Promise<boolean> {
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

  public clearStore(storeName: string): Promise<void> {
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

  public async clearAllStores(): Promise<boolean> {
    if (!this.db) {
      return false;
    }
    try {
      await Promise.all(this.storeNames.map((name) => this.clearStore(name)));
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

  private openDatabase(factory: IDBFactory): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(this.dbName, this.dbVersion);
      } catch (err) {
        reject(err);
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        for (const storeName of this.storeNames) {
          if (!db.objectStoreNames.contains(storeName)) {
            db.createObjectStore(storeName, { keyPath: 'id' });
          }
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
}
