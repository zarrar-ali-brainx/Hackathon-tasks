import { tabRepository } from '@/storage/TabRepository';
import type { TabRecord } from '@/schemas/tabs';

function nowIso(): string {
  return new Date().toISOString();
}

async function handleCreated(tab: chrome.tabs.Tab): Promise<void> {
  if (tab.id === undefined) return;
  const record: TabRecord = {
    tabId: tab.id,
    windowId: tab.windowId,
    url: tab.url ?? '',
    title: tab.title ?? '',
    pinned: tab.pinned ?? false,
    audible: tab.audible ?? false,
    incognito: tab.incognito ?? false,
    firstSeenAt: nowIso(),
    lastActivatedAt: nowIso(),
    ageUnknown: false,
  };
  await tabRepository.upsert(tab.id, record);
}

async function handleActivated(activeInfo: chrome.tabs.TabActiveInfo): Promise<void> {
  await tabRepository.patch(activeInfo.tabId, { lastActivatedAt: nowIso() });
}

async function handleUpdated(
  tabId: number,
  changeInfo: chrome.tabs.TabChangeInfo,
  tab: chrome.tabs.Tab,
): Promise<void> {
  // In-page navigation isn't a new tab — patch mutable fields only, never firstSeenAt/lastActivatedAt.
  const patch: Partial<TabRecord> = {};
  if (changeInfo.url !== undefined) patch.url = changeInfo.url;
  if (changeInfo.title !== undefined) patch.title = changeInfo.title;
  if (changeInfo.pinned !== undefined) patch.pinned = changeInfo.pinned;
  if (changeInfo.audible !== undefined) patch.audible = changeInfo.audible;
  if (Object.keys(patch).length === 0) return;
  await tabRepository.patch(tabId, { ...patch, windowId: tab.windowId });
}

async function handleRemoved(tabId: number): Promise<void> {
  await tabRepository.remove(tabId);
}

export function attachTabTrackerListeners(): void {
  chrome.tabs.onCreated.addListener((tab) => void handleCreated(tab));
  chrome.tabs.onActivated.addListener((info) => void handleActivated(info));
  chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => void handleUpdated(tabId, changeInfo, tab));
  chrome.tabs.onRemoved.addListener((tabId) => void handleRemoved(tabId));
}
