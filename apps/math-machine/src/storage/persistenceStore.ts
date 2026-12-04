import type { SpeechSettings } from '@agami/audio';
import { IndexedDbClient, type StorageBackendMode } from '@agami/storage';
import { sanitizeMathConfig } from '../curriculum/mathConfigManager';
import type { MathMachineConfig } from '../curriculum/mathTypes';

export const DB_NAME = 'agami-math-machine-db';
export const DB_VERSION = 1;
export const CONFIG_STORE = 'config';
export const SETTINGS_STORE = 'settings';
export const ACTIVE_CONFIG_KEY = 'active';
export const APP_SETTINGS_KEY = 'app';

export interface PersistedMathConfigState {
  id: typeof ACTIVE_CONFIG_KEY;
  config: MathMachineConfig;
  updatedAt: string;
}

export interface PersistedAppSettings {
  id: typeof APP_SETTINGS_KEY;
  speech: SpeechSettings;
  muted: boolean;
  updatedAt: string;
}

export type { StorageBackendMode };

export interface PersistenceStoreDeps {
  indexedDB?: IDBFactory | null;
  dbName?: string;
}

/**
 * Persists Math Machine configuration and speech/mute preferences to IndexedDB,
 * falling back cleanly to in-memory storage if third-party iframe storage is blocked.
 */
export class PersistenceStore {
  private readonly client: IndexedDbClient;
  private memoryConfigState: PersistedMathConfigState | null = null;
  private memoryAppSettings: PersistedAppSettings | null = null;

  constructor(deps: PersistenceStoreDeps = {}) {
    this.client = new IndexedDbClient({
      dbName: deps.dbName ?? DB_NAME,
      dbVersion: DB_VERSION,
      storeNames: [CONFIG_STORE, SETTINGS_STORE],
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

  public async loadConfigState(): Promise<PersistedMathConfigState | null> {
    if (!this.isPersistent()) {
      return this.memoryConfigState
        ? {
            ...this.memoryConfigState,
            config: sanitizeMathConfig(this.memoryConfigState.config),
          }
        : null;
    }

    const record = await this.client.readRecord<PersistedMathConfigState>(
      CONFIG_STORE,
      ACTIVE_CONFIG_KEY,
    );
    if (!record || !record.config) {
      return null;
    }
    return {
      ...record,
      config: sanitizeMathConfig(record.config),
    };
  }

  public async saveConfigState(config: MathMachineConfig): Promise<boolean> {
    const payload: PersistedMathConfigState = {
      id: ACTIVE_CONFIG_KEY,
      config: sanitizeMathConfig(config),
      updatedAt: new Date().toISOString(),
    };
    this.memoryConfigState = payload;

    if (!this.isPersistent()) {
      return false;
    }
    return this.client.writeRecord(CONFIG_STORE, payload);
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
    return this.client.writeRecord(SETTINGS_STORE, payload);
  }

  public async clearAll(): Promise<boolean> {
    this.memoryConfigState = null;
    this.memoryAppSettings = null;
    return this.client.clearAllStores();
  }

  public close(): void {
    this.client.close();
  }
}
