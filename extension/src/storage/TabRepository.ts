import { storageService } from '@/storage/StorageService';
import { tabRecordMapSchema, type TabRecord, type TabRecordMap } from '@/schemas/tabs';
import { STORAGE_KEYS } from '@/shared/constants';

class TabRepository {
  async getAll(): Promise<TabRecordMap> {
    return (await storageService.get(STORAGE_KEYS.TABS, tabRecordMapSchema)) ?? {};
  }

  async setAll(records: TabRecordMap): Promise<void> {
    await storageService.set(STORAGE_KEYS.TABS, records, tabRecordMapSchema);
  }

  async upsert(tabId: number, record: TabRecord): Promise<void> {
    await storageService.update(
      STORAGE_KEYS.TABS,
      (prev) => ({ ...prev, [String(tabId)]: record }),
      tabRecordMapSchema,
      {},
    );
  }

  async patch(tabId: number, patch: Partial<TabRecord>): Promise<void> {
    await storageService.update(
      STORAGE_KEYS.TABS,
      (prev) => {
        const existing = prev[String(tabId)];
        if (!existing) return prev;
        return { ...prev, [String(tabId)]: { ...existing, ...patch } };
      },
      tabRecordMapSchema,
      {},
    );
  }

  async remove(tabId: number): Promise<void> {
    await storageService.update(
      STORAGE_KEYS.TABS,
      (prev) => {
        const next = { ...prev };
        delete next[String(tabId)];
        return next;
      },
      tabRecordMapSchema,
      {},
    );
  }
}

export const tabRepository = new TabRepository();
