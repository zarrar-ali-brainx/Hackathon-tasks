import type { ClosedTabRecord } from '@/schemas/undo';

export type RestoreGroup = {
  windowId: number;
  tabs: ClosedTabRecord[];
};

/**
 * Pure grouping/ordering step for restore: one group per original window, each tab sorted by its
 * original index so restore rebuilds the original left-to-right order. Kept separate from
 * background/undo.ts (which does the actual chrome.windows/chrome.tabs calls) so this logic is
 * unit-testable without mocking the chrome.* APIs.
 */
export function groupClosedTabsByWindow(closedTabs: ClosedTabRecord[]): RestoreGroup[] {
  const byWindow = new Map<number, ClosedTabRecord[]>();
  for (const tab of closedTabs) {
    const bucket = byWindow.get(tab.windowId);
    if (bucket) bucket.push(tab);
    else byWindow.set(tab.windowId, [tab]);
  }

  return [...byWindow.entries()]
    .sort(([a], [b]) => a - b)
    .map(([windowId, tabs]) => ({
      windowId,
      tabs: [...tabs].sort((a, b) => a.index - b.index),
    }));
}
