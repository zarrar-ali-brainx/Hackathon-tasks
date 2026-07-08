import { scoreAllTabs } from '@/scoring/scoreAllTabs';
import { tabRepository } from '@/storage/TabRepository';
import { settingsRepository } from '@/storage/SettingsRepository';
import { undoRepository } from '@/storage/UndoRepository';
import { getDownloadingTabIds } from './DownloadTracker';

const UNDO_BADGE_COLOR = '#f59e0b';
const SUGGESTION_BADGE_COLOR = '#334155';

/** An active undo takes badge precedence over the suggestion count until it resolves. */
export async function recomputeBadge(): Promise<void> {
  const undo = await undoRepository.get();
  if (undo && Date.parse(undo.expiresAt) > Date.now()) {
    await chrome.action.setBadgeBackgroundColor({ color: UNDO_BADGE_COLOR });
    await chrome.action.setBadgeText({ text: String(undo.closedTabs.length) });
    return;
  }

  const settings = await settingsRepository.get();
  if (!settings.badgeEnabled) {
    await chrome.action.setBadgeText({ text: '' });
    return;
  }

  const [liveTabs, records] = await Promise.all([chrome.tabs.query({}), tabRepository.getAll()]);
  const suggestions = scoreAllTabs({
    liveTabs,
    records,
    settings,
    downloadingTabIds: getDownloadingTabIds(),
    now: Date.now(),
  });

  await chrome.action.setBadgeBackgroundColor({ color: SUGGESTION_BADGE_COLOR });
  await chrome.action.setBadgeText({ text: suggestions.length > 0 ? String(suggestions.length) : '' });
}

export async function clearBadge(): Promise<void> {
  await chrome.action.setBadgeText({ text: '' });
}
