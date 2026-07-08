import type { TabSuggestion } from '@/scoring/types';
import { usePopupStore } from '../store/usePopupStore';

export function TabRow({ tab }: { tab: TabSuggestion }) {
  const selected = usePopupStore((s) => s.selectedTabIds.has(tab.tabId));
  const toggleTab = usePopupStore((s) => s.toggleTab);

  return (
    <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-800/60">
      <input
        type="checkbox"
        checked={selected}
        onChange={() => toggleTab(tab.tabId)}
        className="mt-1 h-4 w-4 shrink-0 accent-amber-500"
      />
      {/* Sourced from chrome.tabs.Tab.favIconUrl (via the "tabs" permission) — never an external
          favicon-fetch service, which would leak visited hostnames (worse for incognito tabs). */}
      {tab.favIconUrl ? (
        <img src={tab.favIconUrl} alt="" className="mt-0.5 h-4 w-4 shrink-0 rounded-sm" />
      ) : (
        <span className="mt-0.5 h-4 w-4 shrink-0 rounded-sm bg-slate-700" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-slate-100">{tab.title || tab.url}</span>
        <span className="block truncate text-xs text-slate-400">{tab.reasonText}</span>
      </span>
    </label>
  );
}
