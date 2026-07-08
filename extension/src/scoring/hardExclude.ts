import type { TabRecord } from '@/schemas/tabs';
import type { Settings } from '@/schemas/settings';
import type { HardExcludeReason } from './types';

/**
 * Rules that can NEVER be overridden by score, checked in this order. Order only matters for a
 * debuggable "excluded because X" trace — functionally every rule is an equally hard exclude.
 */
export function getHardExcludeReason(
  tab: chrome.tabs.Tab,
  record: TabRecord | undefined,
  settings: Settings,
  downloadingTabIds: Set<number>,
  now: number,
): HardExcludeReason | null {
  if (tab.pinned) return 'pinned';
  if (tab.audible) return 'audible';
  if (tab.active) return 'active';
  if (tab.id !== undefined && downloadingTabIds.has(tab.id)) return 'downloading';

  const firstSeenAt = record ? Date.parse(record.firstSeenAt) : now;
  if (now - firstSeenAt < settings.minTabAgeMs) return 'grace-period';

  return null;
}

export function isInGracePeriod(record: TabRecord | undefined, settings: Settings, now: number): boolean {
  const firstSeenAt = record ? Date.parse(record.firstSeenAt) : now;
  return now - firstSeenAt < settings.minTabAgeMs;
}
