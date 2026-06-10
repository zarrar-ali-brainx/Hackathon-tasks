import type { ZodSchema } from 'zod';
import { STORAGE_KEYS } from '@/shared/constants';

type StorageArea = 'local' | 'sync';

function getArea(area: StorageArea): chrome.storage.StorageArea {
  return area === 'sync' ? chrome.storage.sync : chrome.storage.local;
}

async function storageGet<T>(
  area: StorageArea,
  key: string,
): Promise<T | undefined> {
  const result = await getArea(area).get(key);
  return result[key] as T | undefined;
}

async function storageSet(
  area: StorageArea,
  key: string,
  value: unknown,
): Promise<void> {
  await getArea(area).set({ [key]: value });
}

export class StorageService {
  async get<T>(key: string, schema: ZodSchema<T>, area: StorageArea = 'local'): Promise<T | null> {
    try {
      const raw = await storageGet<unknown>(area, key);
      if (raw === undefined) return null;
      return schema.parse(raw);
    } catch (error) {
      console.error(`[StorageService] Failed to parse ${key}:`, error);
      const backupKey = `fma:corrupt:${key}`;
      const raw = await storageGet(area, key);
      if (raw !== undefined) {
        await storageSet('local', backupKey, raw);
      }
      return null;
    }
  }

  async set<T>(key: string, value: T, schema: ZodSchema<T>, area: StorageArea = 'local'): Promise<void> {
    const parsed = schema.parse(value);
    await storageSet(area, key, parsed);
  }

  async update<T>(
    key: string,
    fn: (prev: T) => T,
    schema: ZodSchema<T>,
    area: StorageArea = 'local',
    defaultValue: T,
  ): Promise<T> {
    const current = (await this.get(key, schema, area)) ?? defaultValue;
    const next = schema.parse(fn(current));
    await this.set(key, next, schema, area);
    return next;
  }

  async remove(key: string, area: StorageArea = 'local'): Promise<void> {
    await getArea(area).remove(key);
  }

  async getSyncWithFallback<T>(
    key: string,
    schema: ZodSchema<T>,
    defaultValue: T,
  ): Promise<T> {
    try {
      const syncValue = await this.get(key, schema, 'sync');
      if (syncValue !== null) return syncValue;
    } catch {
      await storageSet('local', STORAGE_KEYS.SYNC_FALLBACK, true);
    }

    const localValue = await this.get(key, schema, 'local');
    if (localValue !== null) return localValue;
    return defaultValue;
  }

  async setSyncWithFallback<T>(key: string, value: T, schema: ZodSchema<T>): Promise<void> {
    const parsed = schema.parse(value);
    try {
      await storageSet('sync', key, parsed);
    } catch {
      await storageSet('local', STORAGE_KEYS.SYNC_FALLBACK, true);
      await storageSet('local', key, parsed);
    }
  }
}

export const storageService = new StorageService();
