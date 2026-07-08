import type { ZodType } from 'zod';

// Decoupling Input from Output (rather than using zod's ZodSchema<T> alias, which forces
// Input = T) is required so callers get the schema's non-optional Output type for T, even when
// the schema uses .default() and therefore has a narrower/optional Input type.
type Schema<T> = ZodType<T, any, any>;

async function storageGet<T>(key: string): Promise<T | undefined> {
  const result = await chrome.storage.local.get(key);
  return result[key] as T | undefined;
}

async function storageSet(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

/**
 * Thin, Zod-validated wrapper over chrome.storage.local. Tab metadata, settings, and the undo
 * snapshot are all local-device concepts, so this extension only ever uses the local storage area.
 */
export class StorageService {
  async get<T>(key: string, schema: Schema<T>): Promise<T | null> {
    try {
      const raw = await storageGet<unknown>(key);
      if (raw === undefined) return null;
      return schema.parse(raw);
    } catch (error) {
      console.error(`[StorageService] Failed to parse ${key}:`, error);
      const raw = await storageGet(key);
      if (raw !== undefined) {
        await storageSet(`thc:corrupt:${key}`, raw);
      }
      return null;
    }
  }

  async set<T>(key: string, value: T, schema: Schema<T>): Promise<void> {
    const parsed = schema.parse(value);
    await storageSet(key, parsed);
  }

  async update<T>(key: string, fn: (prev: T) => T, schema: Schema<T>, defaultValue: T): Promise<T> {
    const current = (await this.get(key, schema)) ?? defaultValue;
    const next = schema.parse(fn(current));
    await this.set(key, next, schema);
    return next;
  }

  async remove(key: string): Promise<void> {
    await chrome.storage.local.remove(key);
  }
}

export const storageService = new StorageService();
