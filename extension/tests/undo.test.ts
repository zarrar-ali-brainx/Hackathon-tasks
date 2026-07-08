import { describe, it, expect } from 'vitest';
import { groupClosedTabsByWindow } from '@/background/undoGrouping';
import type { ClosedTabRecord } from '@/schemas/undo';

function closedTab(overrides: Partial<ClosedTabRecord> & { tabId: number }): ClosedTabRecord {
  return {
    tabId: overrides.tabId,
    windowId: overrides.windowId ?? 1,
    url: overrides.url ?? 'https://example.com/',
    title: overrides.title ?? `Tab ${overrides.tabId}`,
    index: overrides.index ?? 0,
    pinned: overrides.pinned ?? false,
    incognito: overrides.incognito ?? false,
  };
}

describe('groupClosedTabsByWindow', () => {
  it('groups by window and orders windows ascending', () => {
    const groups = groupClosedTabsByWindow([
      closedTab({ tabId: 1, windowId: 2, index: 0 }),
      closedTab({ tabId: 2, windowId: 1, index: 0 }),
    ]);
    expect(groups.map((g) => g.windowId)).toEqual([1, 2]);
  });

  it('orders tabs within a window by original index', () => {
    const groups = groupClosedTabsByWindow([
      closedTab({ tabId: 1, windowId: 1, index: 3 }),
      closedTab({ tabId: 2, windowId: 1, index: 1 }),
      closedTab({ tabId: 3, windowId: 1, index: 2 }),
    ]);
    expect(groups[0].tabs.map((t) => t.tabId)).toEqual([2, 3, 1]);
  });

  it('handles an empty list', () => {
    expect(groupClosedTabsByWindow([])).toEqual([]);
  });
});
