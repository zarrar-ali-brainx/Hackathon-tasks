import { usePopupStore } from '../store/usePopupStore';

export function ConfirmBar() {
  const selectedCount = usePopupStore((s) => s.selectedTabIds.size);
  const selectAll = usePopupStore((s) => s.selectAll);
  const selectNone = usePopupStore((s) => s.selectNone);
  const requestCleanup = usePopupStore((s) => s.requestCleanup);

  return (
    <div className="sticky bottom-0 flex items-center justify-between gap-2 border-t border-slate-800 bg-slate-950 px-3 py-2">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span>{selectedCount} selected</span>
        <button type="button" onClick={selectAll} className="text-amber-400 hover:underline">
          All
        </button>
        <button type="button" onClick={selectNone} className="text-amber-400 hover:underline">
          None
        </button>
      </div>
      <button
        type="button"
        disabled={selectedCount === 0}
        onClick={requestCleanup}
        className="rounded-lg bg-amber-500 px-3 py-1.5 text-sm font-medium text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Clean Up
      </button>
    </div>
  );
}
