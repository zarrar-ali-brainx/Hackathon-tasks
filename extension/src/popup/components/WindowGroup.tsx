import type { WindowGroupDTO } from '@/messaging/types';
import { usePopupStore } from '../store/usePopupStore';
import { TabRow } from './TabRow';

export function WindowGroup({ group }: { group: WindowGroupDTO }) {
  const selectedTabIds = usePopupStore((s) => s.selectedTabIds);
  const setWindowSelected = usePopupStore((s) => s.setWindowSelected);
  const tabIds = group.tabs.map((t) => t.tabId);
  const allSelected = tabIds.length > 0 && tabIds.every((id) => selectedTabIds.has(id));

  return (
    <section className="mb-3">
      <header className="mb-1 flex items-center justify-between px-2">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          {group.label} · {group.tabs.length}
        </h2>
        <button
          type="button"
          onClick={() => setWindowSelected(tabIds, !allSelected)}
          className="text-xs text-amber-400 hover:underline"
        >
          {allSelected ? 'Deselect all' : 'Select all'}
        </button>
      </header>
      <div className="rounded-xl bg-slate-900/60 p-1">
        {group.tabs.map((tab) => (
          <TabRow key={tab.tabId} tab={tab} />
        ))}
      </div>
    </section>
  );
}
