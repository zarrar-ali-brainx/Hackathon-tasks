import type { TabRecord } from '@/schemas/tabs';
import { DUPLICATE_SCORE_BONUS } from '@/shared/constants';
import { getHardExcludeReason, isInGracePeriod } from './hardExclude';
import { buildDuplicateGroups, type DuplicateGroup } from './duplicateGroups';
import { scoreIdle } from './idleScore';
import { buildReasons, formatReasonText } from './reasons';
import type { ScoringInput, TabSuggestion, TabWithRecord } from './types';

/** Synthetic record for a live tab we have no tracked history for (freshly reconciled). */
function syntheticRecord(tab: chrome.tabs.Tab, now: number): TabRecord {
  const nowIso = new Date(now).toISOString();
  return {
    tabId: tab.id ?? -1,
    windowId: tab.windowId ?? -1,
    url: tab.url ?? '',
    title: tab.title ?? '',
    pinned: tab.pinned ?? false,
    audible: tab.audible ?? false,
    incognito: tab.incognito ?? false,
    firstSeenAt: nowIso,
    lastActivatedAt: nowIso,
    ageUnknown: true,
  };
}

/**
 * Pure orchestrator: no chrome.* calls. Callers gather liveTabs (chrome.tabs.query), the tracked
 * TabRecordMap, current Settings, and the best-effort downloading-tab set, then call this. O(n
 * log n) — one join pass, one duplicate-grouping pass, one sort. Comfortably sub-millisecond for
 * the 40+ tab case the performance requirement targets.
 */
export function scoreAllTabs(input: ScoringInput): TabSuggestion[] {
  const { liveTabs, records, settings, downloadingTabIds, now } = input;

  const withRecords: TabWithRecord[] = liveTabs.map((tab) => {
    const record = tab.id !== undefined ? records[String(tab.id)] : undefined;
    return { tab, record: record ?? syntheticRecord(tab, now) };
  });

  const duplicateEligible = withRecords.filter((entry) => !isInGracePeriod(entry.record, settings, now));
  const duplicateGroups = settings.duplicateDetectionEnabled
    ? buildDuplicateGroups(duplicateEligible)
    : new Map<number, DuplicateGroup>();

  const suggestions: TabSuggestion[] = [];

  for (const { tab, record } of withRecords) {
    if (tab.id === undefined) continue;

    const excludeReason = getHardExcludeReason(tab, record, settings, downloadingTabIds, now);
    if (excludeReason !== null) continue;

    const idleMs = now - Date.parse(record.lastActivatedAt);
    const idleScore = scoreIdle(idleMs, settings.idleThresholdMs);

    const group = duplicateGroups.get(tab.id);
    const isDuplicateMember = group !== undefined && group.canonicalTabId !== tab.id;
    const duplicateScore = isDuplicateMember ? DUPLICATE_SCORE_BONUS : 0;

    const totalScore = Math.min(100, idleScore + duplicateScore);
    if (totalScore <= 0) continue;

    const canonicalTab = isDuplicateMember ? group!.members.find((m) => m.tab.id === group!.canonicalTabId) : undefined;
    const reasons = buildReasons({
      idleMs,
      idleThresholdMs: settings.idleThresholdMs,
      duplicateGroupOtherCount: isDuplicateMember ? group!.members.length - 1 : 0,
      canonicalTitle: canonicalTab?.tab.title,
    });

    suggestions.push({
      tabId: tab.id,
      windowId: tab.windowId ?? -1,
      title: tab.title ?? '',
      url: tab.url ?? '',
      favIconUrl: tab.favIconUrl,
      incognito: tab.incognito ?? false,
      idleMs,
      score: totalScore,
      reasons,
      reasonText: formatReasonText(reasons),
      duplicateOf: isDuplicateMember ? group!.canonicalTabId : undefined,
    });
  }

  return suggestions.sort((a, b) => b.score - a.score);
}
