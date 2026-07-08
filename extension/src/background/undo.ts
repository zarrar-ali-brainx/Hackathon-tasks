import { undoSnapshotSchema, type ClosedTabRecord, type UndoSnapshot } from '@/schemas/undo';
import { undoRepository } from '@/storage/UndoRepository';
import { settingsRepository } from '@/storage/SettingsRepository';
import { ALARM_NAMES } from '@/shared/constants';
import { broadcast } from '@/messaging/MessageBus';
import type { CloseImpactData, UndoStateData } from '@/messaging/types';
import { groupClosedTabsByWindow } from './undoGrouping';
import { recomputeBadge, clearBadge } from './badge';

const NOTIFICATION_ICON = 'icon.svg';

export async function checkCloseImpact(tabIds: number[]): Promise<CloseImpactData> {
  const allWindows = await chrome.windows.getAll({ populate: true });
  const selectedSet = new Set(tabIds);

  const willCloseWindowIds: number[] = [];
  for (const win of allWindows) {
    if (win.id === undefined || !win.tabs) continue;
    const windowTabIds = win.tabs.map((t) => t.id).filter((id): id is number => id !== undefined);
    if (windowTabIds.length === 0) continue;
    const allSelected = windowTabIds.every((id) => selectedSet.has(id));
    if (allSelected) willCloseWindowIds.push(win.id);
  }

  const willCloseAllOpenWindows = willCloseWindowIds.length > 0 && willCloseWindowIds.length === allWindows.length;

  return { willCloseWindowIds, willCloseAllOpenWindows };
}

export async function confirmCleanup(
  tabIds: number[],
  acknowledgedWindowClose: boolean,
): Promise<{ closedCount: number } | { error: string }> {
  if (tabIds.length === 0) return { error: 'No tabs selected' };

  const impact = await checkCloseImpact(tabIds);
  if (impact.willCloseWindowIds.length > 0 && !acknowledgedWindowClose) {
    return { error: 'Closing this selection will close a window — acknowledgement required' };
  }

  const closedTabs: ClosedTabRecord[] = [];
  for (const tabId of tabIds) {
    try {
      const tab = await chrome.tabs.get(tabId);
      closedTabs.push({
        tabId,
        windowId: tab.windowId,
        url: tab.url ?? '',
        title: tab.title ?? '',
        index: tab.index,
        pinned: tab.pinned ?? false,
        incognito: tab.incognito ?? false,
      });
    } catch {
      // Tab already gone — skip it, nothing to snapshot or close.
    }
  }
  if (closedTabs.length === 0) return { error: 'Selected tabs no longer exist' };

  await chrome.tabs.remove(closedTabs.map((t) => t.tabId));

  const settings = await settingsRepository.get();
  const snapshotId = crypto.randomUUID();
  const now = Date.now();
  const snapshot: UndoSnapshot = undoSnapshotSchema.parse({
    snapshotId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + settings.undoWindowMs).toISOString(),
    closedTabs,
    closedWindowIds: impact.willCloseWindowIds,
    notificationId: snapshotId,
  });
  await undoRepository.save(snapshot);

  await chrome.alarms.create(ALARM_NAMES.UNDO_EXPIRY, { delayInMinutes: settings.undoWindowMs / 60_000 });

  await chrome.notifications.create(snapshotId, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL(NOTIFICATION_ICON),
    title: 'Tab Hoarder Cleanup Assistant',
    message: `Closed ${closedTabs.length} tab${closedTabs.length > 1 ? 's' : ''}. Undo available for ${Math.round(settings.undoWindowMs / 1000)}s.`,
    buttons: [{ title: 'Undo' }],
    priority: 1,
  });

  await recomputeBadge();
  broadcast({ type: 'UNDO_STATE_CHANGED', payload: await getUndoState() });

  return { closedCount: closedTabs.length };
}

export async function undoCleanup(): Promise<{ restoredCount: number } | { error: string }> {
  const snapshot = await undoRepository.get();
  if (!snapshot) return { error: 'Nothing to undo' };
  if (Date.parse(snapshot.expiresAt) <= Date.now()) {
    await finalizeUndoExpiry();
    return { error: 'Undo expired' };
  }

  const groups = groupClosedTabsByWindow(snapshot.closedTabs);
  let restoredCount = 0;

  for (const group of groups) {
    let targetWindowId: number | null = null;
    try {
      const win = await chrome.windows.get(group.windowId);
      targetWindowId = win.id ?? null;
    } catch {
      targetWindowId = null; // Original window is gone — this is the last-window-closes case.
    }

    for (const [i, tab] of group.tabs.entries()) {
      if (targetWindowId === null) {
        if (i === 0) {
          const created = await chrome.windows.create({ url: tab.url, incognito: tab.incognito, focused: true });
          targetWindowId = created.id ?? null;
          restoredCount += 1;
          continue;
        }
        await chrome.tabs.create({ windowId: targetWindowId ?? undefined, url: tab.url, pinned: tab.pinned });
      } else {
        await chrome.tabs.create({ windowId: targetWindowId, index: tab.index, url: tab.url, pinned: tab.pinned });
      }
      restoredCount += 1;
    }
  }

  await finalizeUndo(snapshot);
  return { restoredCount };
}

async function finalizeUndo(snapshot: UndoSnapshot): Promise<void> {
  await undoRepository.clear();
  await chrome.alarms.clear(ALARM_NAMES.UNDO_EXPIRY);
  if (snapshot.notificationId) await chrome.notifications.clear(snapshot.notificationId);
  await recomputeBadge();
  broadcast({ type: 'UNDO_STATE_CHANGED', payload: { active: false } });
}

/** Undo window elapsed with no user action — the normal "cleanup finalized" path. */
export async function finalizeUndoExpiry(): Promise<void> {
  const snapshot = await undoRepository.get();
  await undoRepository.clear();
  if (snapshot?.notificationId) await chrome.notifications.clear(snapshot.notificationId);
  await clearBadge();
  await recomputeBadge();
  broadcast({ type: 'UNDO_STATE_CHANGED', payload: { active: false } });
}

export async function getUndoState(): Promise<UndoStateData> {
  const snapshot = await undoRepository.get();
  if (!snapshot) return { active: false };
  const remainingMs = Date.parse(snapshot.expiresAt) - Date.now();
  if (remainingMs <= 0) return { active: false };
  return { active: true, remainingMs, closedCount: snapshot.closedTabs.length };
}
