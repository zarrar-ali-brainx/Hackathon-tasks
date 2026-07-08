import { onMessage } from '@/messaging/MessageBus';
import type { Message, MessageResponse, SuggestionsData } from '@/messaging/types';
import { scoreAllTabs } from '@/scoring/scoreAllTabs';
import { tabRepository } from '@/storage/TabRepository';
import { settingsRepository } from '@/storage/SettingsRepository';
import { ALARM_NAMES, BADGE_REFRESH_PERIOD_MINUTES } from '@/shared/constants';
import { attachTabTrackerListeners } from './TabTracker';
import { attachDownloadTrackerListeners, getDownloadingTabIds, rebuildDownloadingTabIds } from './DownloadTracker';
import { reconcileTabs } from './reconcile';
import { recomputeBadge } from './badge';
import { buildWindowGroups } from './windowGroups';
import { getIncognitoInfo } from './incognito';
import { checkCloseImpact, confirmCleanup, undoCleanup, getUndoState, finalizeUndoExpiry } from './undo';

async function getSuggestions(): Promise<SuggestionsData> {
  await reconcileTabs();
  const [liveTabs, records, settings, windows] = await Promise.all([
    chrome.tabs.query({}),
    tabRepository.getAll(),
    settingsRepository.get(),
    chrome.windows.getAll(),
  ]);

  const suggestions = scoreAllTabs({
    liveTabs,
    records,
    settings,
    downloadingTabIds: getDownloadingTabIds(),
    now: Date.now(),
  });

  return {
    generatedAt: new Date().toISOString(),
    windows: buildWindowGroups(suggestions, windows),
  };
}

async function handleMessage(message: Message): Promise<MessageResponse> {
  switch (message.type) {
    case 'GET_SUGGESTIONS': {
      return { success: true, data: await getSuggestions() };
    }
    case 'CHECK_CLOSE_IMPACT': {
      return { success: true, data: await checkCloseImpact(message.payload.tabIds) };
    }
    case 'CONFIRM_CLEANUP': {
      const result = await confirmCleanup(message.payload.tabIds, message.payload.acknowledgedWindowClose);
      if ('error' in result) return { success: false, error: result.error };
      return { success: true, data: result };
    }
    case 'UNDO_CLEANUP': {
      const result = await undoCleanup();
      if ('error' in result) return { success: false, error: result.error };
      return { success: true, data: result };
    }
    case 'GET_UNDO_STATE': {
      return { success: true, data: await getUndoState() };
    }
    case 'GET_SETTINGS': {
      return { success: true, data: await settingsRepository.get() };
    }
    case 'SAVE_SETTINGS': {
      await settingsRepository.save(message.payload);
      await recomputeBadge();
      return { success: true, data: message.payload };
    }
    case 'GET_INCOGNITO_INFO': {
      return { success: true, data: await getIncognitoInfo() };
    }
    default:
      return { success: false, error: 'Unknown message type' };
  }
}

async function initialize(): Promise<void> {
  await reconcileTabs();
  await rebuildDownloadingTabIds();
  await recomputeBadge();
  await chrome.alarms.create(ALARM_NAMES.BADGE_REFRESH, { periodInMinutes: BADGE_REFRESH_PERIOD_MINUTES });
}

chrome.runtime.onInstalled.addListener(() => void initialize());
chrome.runtime.onStartup.addListener(() => void initialize());

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAMES.BADGE_REFRESH) void recomputeBadge();
  if (alarm.name === ALARM_NAMES.UNDO_EXPIRY) void finalizeUndoExpiry();
});

chrome.notifications.onButtonClicked.addListener((notificationId) => {
  void undoCleanup().then(() => chrome.notifications.clear(notificationId));
});

attachTabTrackerListeners();
attachDownloadTrackerListeners();
onMessage(handleMessage);

// Service workers can be evicted and respawned at any time — top-level code (this call) is the
// only thing guaranteed to run on every respawn, not just on install/browser-startup.
void initialize();
