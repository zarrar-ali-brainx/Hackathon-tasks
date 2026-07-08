import type { TabSuggestion } from '@/scoring/types';
import type { WindowGroupDTO } from '@/messaging/types';

/** Groups suggestions by window and assigns user-facing labels — raw Chrome window IDs are never shown. */
export function buildWindowGroups(suggestions: TabSuggestion[], windows: chrome.windows.Window[]): WindowGroupDTO[] {
  const windowById = new Map(windows.filter((w) => w.id !== undefined).map((w) => [w.id as number, w]));

  const byWindow = new Map<number, TabSuggestion[]>();
  for (const s of suggestions) {
    const bucket = byWindow.get(s.windowId);
    if (bucket) bucket.push(s);
    else byWindow.set(s.windowId, [s]);
  }

  const orderedWindowIds = [...byWindow.keys()].sort((a, b) => a - b);
  let counter = 1;

  return orderedWindowIds.map((windowId) => {
    const win = windowById.get(windowId);
    const incognito = win?.incognito ?? false;
    const focused = win?.focused ?? false;
    const baseLabel = focused ? 'Current Window' : `Window ${counter++}`;
    return {
      windowId,
      incognito,
      focused,
      label: incognito ? `${baseLabel} (Incognito)` : baseLabel,
      tabs: byWindow.get(windowId) ?? [],
    };
  });
}
