import { z } from 'zod';
import { STORAGE_KEYS } from '@/shared/constants';
import {
  preferencesSchema,
  scheduleSchema,
  whitelistEntrySchema,
  type Preferences,
  type Schedule,
  type WhitelistEntry,
} from '@/schemas/settings';
import { storageService } from './StorageService';

const schedulesArraySchema = z.array(scheduleSchema);
const whitelistArraySchema = z.array(whitelistEntrySchema);

const defaultPreferences: Preferences = preferencesSchema.parse({});

export class SettingsRepository {
  async getPreferences(): Promise<Preferences> {
    const prefs = await storageService.getSyncWithFallback(
      STORAGE_KEYS.SETTINGS,
      preferencesSchema,
      defaultPreferences,
    );
    return preferencesSchema.parse(prefs);
  }

  async savePreferences(prefs: Preferences): Promise<void> {
    await storageService.setSyncWithFallback(STORAGE_KEYS.SETTINGS, prefs, preferencesSchema);
  }

  async getSchedules(): Promise<Schedule[]> {
    const schedules = await storageService.getSyncWithFallback(
      STORAGE_KEYS.SCHEDULES,
      schedulesArraySchema,
      [],
    );
    return schedules.map((s) => scheduleSchema.parse(s));
  }

  async saveSchedules(schedules: Schedule[]): Promise<void> {
    await storageService.setSyncWithFallback(
      STORAGE_KEYS.SCHEDULES,
      schedules,
      schedulesArraySchema,
    );
  }

  async getWhitelist(): Promise<WhitelistEntry[]> {
    return storageService.getSyncWithFallback(STORAGE_KEYS.WHITELIST, whitelistArraySchema, []);
  }

  async saveWhitelist(whitelist: WhitelistEntry[]): Promise<void> {
    await storageService.setSyncWithFallback(
      STORAGE_KEYS.WHITELIST,
      whitelist,
      whitelistArraySchema,
    );
  }

  async getWhitelistDomains(): Promise<string[]> {
    const whitelist = await this.getWhitelist();
    return whitelist.map((e) => e.domain);
  }
}

export const settingsRepository = new SettingsRepository();
