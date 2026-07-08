import { normalizeUrl } from '@/scoring/normalizeUrl';

/**
 * Best-effort in-progress-download → tab mapping. chrome.downloads.DownloadItem has no tabId
 * field, so we match a download's referrer (fallback: its own url) against currently open tab
 * URLs. This is a heuristic, not a guarantee — documented as a known gap in PRD.md §9.5. The set
 * is in-memory only (not persisted): downloads are short-lived, and it's rebuilt defensively from
 * chrome.downloads.search on every reconciliation pass.
 */
const downloadingTabIds = new Set<number>();

async function matchTabIdForDownload(item: Pick<chrome.downloads.DownloadItem, 'referrer' | 'url'>): Promise<number | null> {
  const key = normalizeUrl(item.referrer) ?? normalizeUrl(item.url);
  if (key === null) return null;
  const tabs = await chrome.tabs.query({});
  const match = tabs.find((t) => normalizeUrl(t.url) === key);
  return match?.id ?? null;
}

export function getDownloadingTabIds(): Set<number> {
  return new Set(downloadingTabIds);
}

export async function rebuildDownloadingTabIds(): Promise<void> {
  downloadingTabIds.clear();
  const inProgress = await chrome.downloads.search({ state: 'in_progress' });
  for (const item of inProgress) {
    const tabId = await matchTabIdForDownload(item);
    if (tabId !== null) downloadingTabIds.add(tabId);
  }
}

export function attachDownloadTrackerListeners(): void {
  chrome.downloads.onCreated.addListener((item) => {
    void matchTabIdForDownload(item).then((tabId) => {
      if (tabId !== null) downloadingTabIds.add(tabId);
    });
  });

  chrome.downloads.onChanged.addListener((delta) => {
    if (delta.state && (delta.state.current === 'complete' || delta.state.current === 'interrupted')) {
      void chrome.downloads.search({ id: delta.id }).then(([item]) => {
        if (!item) return;
        void matchTabIdForDownload(item).then((tabId) => {
          if (tabId !== null) downloadingTabIds.delete(tabId);
        });
      });
    }
  });
}
