import { storageService } from '@/storage/StorageService';
import { settingsSchema, DEFAULT_SETTINGS, type Settings } from '@/schemas/settings';
import { STORAGE_KEYS } from '@/shared/constants';

class SettingsRepository {
  async get(): Promise<Settings> {
    return (await storageService.get(STORAGE_KEYS.SETTINGS, settingsSchema)) ?? DEFAULT_SETTINGS;
  }

  async save(settings: Settings): Promise<void> {
    await storageService.set(STORAGE_KEYS.SETTINGS, settings, settingsSchema);
  }
}

export const settingsRepository = new SettingsRepository();
