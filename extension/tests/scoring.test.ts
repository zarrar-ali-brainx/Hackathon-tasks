import { describe, it, expect } from 'vitest';
import { scoreAllTabs } from '@/scoring/scoreAllTabs';
import type { TabRecord } from '@/schemas/tabs';
import type { Settings } from '@/schemas/settings';

const NOW = Date.parse('2026-07-08T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;

const settings: Settings = {
  idleThresholdMs: 3 * DAY,
  minTabAgeMs: 10 * MIN,
  undoWindowMs: 60_000,
  duplicateDetectionEnabled: true,
  badgeEnabled: true,
};

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

function tab(overrides: Partial<chrome.tabs.Tab> & { id: number }): chrome.tabs.Tab {
  return {
    id: overrides.id,
    windowId: overrides.windowId ?? 1,
    url: overrides.url ?? 'https://example.com/',
    title: overrides.title ?? `Tab ${overrides.id}`,
    pinned: overrides.pinned ?? false,
    audible: overrides.audible ?? false,
    active: overrides.active ?? false,
    incognito: overrides.incognito ?? false,
    index: overrides.index ?? 0,
    highlighted: false,
    selected: false,
    discarded: false,
    autoDiscardable: true,
    groupId: -1,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any;
}

function record(overrides: Partial<TabRecord> & { tabId: number }): TabRecord {
  return {
    tabId: overrides.tabId,
    windowId: overrides.windowId ?? 1,
    url: overrides.url ?? 'https://example.com/',
    title: overrides.title ?? `Tab ${overrides.tabId}`,
    pinned: overrides.pinned ?? false,
    audible: overrides.audible ?? false,
    incognito: overrides.incognito ?? false,
    firstSeenAt: overrides.firstSeenAt ?? iso(NOW - 30 * DAY),
    lastActivatedAt: overrides.lastActivatedAt ?? iso(NOW - 30 * DAY),
    ageUnknown: overrides.ageUnknown ?? false,
  };
}

function score(tabs: chrome.tabs.Tab[], records: Record<string, TabRecord>, overrides: Partial<Settings> = {}) {
  return scoreAllTabs({
    liveTabs: tabs,
    records,
    settings: { ...settings, ...overrides },
    downloadingTabIds: new Set(),
    now: NOW,
  });
}

describe('scoreAllTabs — hard excludes', () => {
  it('never suggests a pinned tab even if very idle', () => {
    const t = tab({ id: 1, pinned: true });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - 30 * DAY) });
    expect(score([t], { '1': r })).toEqual([]);
  });

  it('never suggests an audible tab even if very idle', () => {
    const t = tab({ id: 1, audible: true });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - 30 * DAY) });
    expect(score([t], { '1': r })).toEqual([]);
  });

  it('never suggests the active tab even if very idle', () => {
    const t = tab({ id: 1, active: true });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - 30 * DAY) });
    expect(score([t], { '1': r })).toEqual([]);
  });

  it('never suggests a tab with a download in progress', () => {
    const t = tab({ id: 1 });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - 30 * DAY) });
    const result = scoreAllTabs({
      liveTabs: [t],
      records: { '1': r },
      settings,
      downloadingTabIds: new Set([1]),
      now: NOW,
    });
    expect(result).toEqual([]);
  });

  it('never suggests a tab younger than the grace period, even if it looks stale', () => {
    const t = tab({ id: 1 });
    // firstSeenAt is recent (within grace period) despite lastActivatedAt claiming otherwise.
    const r = record({ tabId: 1, firstSeenAt: iso(NOW - 1 * MIN), lastActivatedAt: iso(NOW - 30 * DAY) });
    expect(score([t], { '1': r })).toEqual([]);
  });
});

describe('scoreAllTabs — idle scoring', () => {
  it('scores 0 (not suggested) just under the idle threshold', () => {
    const t = tab({ id: 1 });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - (settings.idleThresholdMs - MIN)) });
    expect(score([t], { '1': r })).toEqual([]);
  });

  it('scores ~50 right at the idle threshold', () => {
    const t = tab({ id: 1 });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - settings.idleThresholdMs) });
    const result = score([t], { '1': r });
    expect(result).toHaveLength(1);
    expect(result[0].score).toBeCloseTo(50, 0);
    expect(result[0].reasonText).toMatch(/Idle/);
  });

  it('saturates to 100 at 2x the idle threshold and beyond', () => {
    const t = tab({ id: 1 });
    const r = record({ tabId: 1, lastActivatedAt: iso(NOW - settings.idleThresholdMs * 5) });
    const result = score([t], { '1': r });
    expect(result[0].score).toBe(100);
  });

  it('treats a live tab with no tracked record as freshly seen, not ancient', () => {
    const t = tab({ id: 1 });
    expect(score([t], {})).toEqual([]);
  });
});

describe('scoreAllTabs — duplicate detection', () => {
  it('flags true duplicates (same URL, different fragment) and keeps the most-recently-active as canonical', () => {
    const older = tab({ id: 1, url: 'https://example.com/article?id=1#scrollA', active: true });
    const newer = tab({ id: 2, url: 'https://example.com/article?id=1#scrollB' });
    const records = {
      '1': record({ tabId: 1, url: 'https://example.com/article?id=1#scrollA', lastActivatedAt: iso(NOW - 1 * HOUR) }),
      '2': record({ tabId: 2, url: 'https://example.com/article?id=1#scrollB', lastActivatedAt: iso(NOW - 40 * DAY) }),
    };
    const result = score([older, newer], records);
    // tab 1 is active -> hard-excluded regardless of being canonical.
    expect(result).toHaveLength(1);
    expect(result[0].tabId).toBe(2);
    expect(result[0].duplicateOf).toBe(1);
    expect(result[0].reasonText).toMatch(/Duplicate/);
  });

  it('does not flag near-duplicates with different query strings', () => {
    const a = tab({ id: 1, url: 'https://example.com/search?q=cats' });
    const b = tab({ id: 2, url: 'https://example.com/search?q=dogs' });
    const records = {
      '1': record({ tabId: 1, url: 'https://example.com/search?q=cats', lastActivatedAt: iso(NOW - 1 * HOUR) }),
      '2': record({ tabId: 2, url: 'https://example.com/search?q=dogs', lastActivatedAt: iso(NOW - 1 * HOUR) }),
    };
    expect(score([a, b], records)).toEqual([]);
  });

  it('does not group a grace-period tab into a duplicate set', () => {
    const old = tab({ id: 1, url: 'https://example.com/x' });
    const fresh = tab({ id: 2, url: 'https://example.com/x' });
    const records = {
      '1': record({ tabId: 1, url: 'https://example.com/x', lastActivatedAt: iso(NOW - 1 * HOUR) }),
      '2': record({
        tabId: 2,
        url: 'https://example.com/x',
        firstSeenAt: iso(NOW - 1 * MIN),
        lastActivatedAt: iso(NOW - 1 * MIN),
      }),
    };
    // fresh tab (id 2) is excluded outright by the grace period; old tab (id 1) must not pick up
    // a duplicate score from it since a group needs >= 2 eligible members.
    expect(score([old, fresh], records)).toEqual([]);
  });

  it('can be disabled via settings', () => {
    const a = tab({ id: 1, url: 'https://example.com/x', active: true });
    const b = tab({ id: 2, url: 'https://example.com/x' });
    const records = {
      '1': record({ tabId: 1, url: 'https://example.com/x', lastActivatedAt: iso(NOW - 1 * HOUR) }),
      '2': record({ tabId: 2, url: 'https://example.com/x', lastActivatedAt: iso(NOW - 1 * HOUR) }),
    };
    expect(score([a, b], records, { duplicateDetectionEnabled: false })).toEqual([]);
  });
});

describe('scoreAllTabs — combined & sorting', () => {
  it('combines idle and duplicate scores, capped at 100, and sorts descending', () => {
    const canonical = tab({ id: 1, url: 'https://example.com/x', active: true });
    const idleDuplicate = tab({ id: 2, url: 'https://example.com/x' });
    const idleOnly = tab({ id: 3, url: 'https://example.com/y' });
    const records = {
      '1': record({ tabId: 1, url: 'https://example.com/x', lastActivatedAt: iso(NOW - 1 * HOUR) }),
      '2': record({ tabId: 2, url: 'https://example.com/x', lastActivatedAt: iso(NOW - settings.idleThresholdMs * 3) }),
      '3': record({ tabId: 3, url: 'https://example.com/y', lastActivatedAt: iso(NOW - settings.idleThresholdMs) }),
    };
    const result = score([canonical, idleDuplicate, idleOnly], records);
    expect(result.map((r) => r.tabId)).toEqual([2, 3]);
    expect(result[0].score).toBe(100);
    expect(result[1].score).toBeCloseTo(50, 0);
  });
});
