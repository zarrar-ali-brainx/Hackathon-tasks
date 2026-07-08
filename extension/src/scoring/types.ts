import type { TabRecord } from '@/schemas/tabs';
import type { Settings } from '@/schemas/settings';

export type ReasonCode = 'idle' | 'duplicate';
export type Reason = { code: ReasonCode; label: string };

export type TabSuggestion = {
  tabId: number;
  windowId: number;
  title: string;
  url: string;
  favIconUrl?: string;
  incognito: boolean;
  idleMs: number;
  score: number;
  reasons: Reason[];
  reasonText: string;
  duplicateOf?: number;
};

export type HardExcludeReason = 'pinned' | 'audible' | 'active' | 'downloading' | 'grace-period';

export type TabWithRecord = {
  tab: chrome.tabs.Tab;
  record: TabRecord;
};

export type ScoringInput = {
  liveTabs: chrome.tabs.Tab[];
  records: Record<string, TabRecord>;
  settings: Settings;
  downloadingTabIds: Set<number>;
  now: number;
};
