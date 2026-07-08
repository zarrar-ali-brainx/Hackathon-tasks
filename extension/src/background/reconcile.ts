import { tabRepository } from '@/storage/TabRepository';
import type { TabRecord, TabRecordMap } from '@/schemas/tabs';

/**
 * Idempotent sync between our tracked TabRecordMap and the live browser state. Called at
 * background top-level scope AND explicitly in onInstalled/onStartup, because a Manifest V3
 * service worker can be evicted and respawned at any time — only top-level code is guaranteed to
 * run on every respawn. Untracked live tabs (e.g. after a browser restart, or a missed event
 * during an eviction window) are added as freshly-seen rather than guessed at, so they never get
 * wrongly flagged as ancient-stale. Records for tabs that no longer exist are pruned.
 */
export async function reconcileTabs(): Promise<void> {
  const [liveTabs, records] = await Promise.all([chrome.tabs.query({}), tabRepository.getAll()]);
  const nowIso = new Date().toISOString();

  const next: TabRecordMap = {};
  for (const tab of liveTabs) {
    if (tab.id === undefined) continue;
    const existing = records[String(tab.id)];
    if (existing) {
      next[String(tab.id)] = existing;
    } else {
      const record: TabRecord = {
        tabId: tab.id,
        windowId: tab.windowId,
        url: tab.url ?? '',
        title: tab.title ?? '',
        pinned: tab.pinned ?? false,
        audible: tab.audible ?? false,
        incognito: tab.incognito ?? false,
        firstSeenAt: nowIso,
        lastActivatedAt: nowIso,
        ageUnknown: true,
      };
      next[String(tab.id)] = record;
    }
  }

  await tabRepository.setAll(next);
}
