import type { TabWithRecord } from './types';
import { normalizeUrl } from './normalizeUrl';

export type DuplicateGroup = {
  key: string;
  members: TabWithRecord[];
  canonicalTabId: number;
};

/**
 * Groups tabs by exact normalized URL (see normalizeUrl). Callers should exclude grace-period
 * tabs from the input entirely — a brand-new tab must never trigger a duplicate suggestion.
 * The canonical (kept, never-suggested-as-duplicate) tab in each group is whichever was most
 * recently active — the one the user most recently cared about.
 */
export function buildDuplicateGroups(eligible: TabWithRecord[]): Map<number, DuplicateGroup> {
  const byUrl = new Map<string, TabWithRecord[]>();

  for (const entry of eligible) {
    const key = normalizeUrl(entry.tab.url);
    if (key === null) continue;
    const bucket = byUrl.get(key);
    if (bucket) bucket.push(entry);
    else byUrl.set(key, [entry]);
  }

  const groupsByTabId = new Map<number, DuplicateGroup>();
  for (const [key, members] of byUrl) {
    if (members.length < 2) continue;

    const canonical = members.reduce((latest, current) =>
      Date.parse(current.record.lastActivatedAt) > Date.parse(latest.record.lastActivatedAt) ? current : latest,
    );
    const group: DuplicateGroup = {
      key,
      members,
      canonicalTabId: canonical.tab.id!,
    };
    for (const member of members) {
      if (member.tab.id !== undefined) groupsByTabId.set(member.tab.id, group);
    }
  }

  return groupsByTabId;
}
