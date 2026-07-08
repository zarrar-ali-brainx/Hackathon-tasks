import { useEffect, useState } from 'react';
import { usePopupStore } from '../store/usePopupStore';

export function UndoBanner() {
  const undoState = usePopupStore((s) => s.undoState);
  const restoredMessage = usePopupStore((s) => s.restoredMessage);
  const undo = usePopupStore((s) => s.undo);
  const [remainingMs, setRemainingMs] = useState(undoState.active ? undoState.remainingMs : 0);

  useEffect(() => {
    if (!undoState.active) return;
    setRemainingMs(undoState.remainingMs);
    const interval = setInterval(() => {
      setRemainingMs((prev) => Math.max(0, prev - 1000));
    }, 1000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoState.active]);

  if (!undoState.active) {
    if (restoredMessage) {
      return (
        <div className="mx-3 mb-2 rounded-lg bg-emerald-900/60 px-3 py-2 text-sm text-emerald-200">
          {restoredMessage}
        </div>
      );
    }
    return null;
  }

  return (
    <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-lg bg-amber-900/60 px-3 py-2 text-sm text-amber-100">
      <span>
        Closed {undoState.closedCount} tab{undoState.closedCount === 1 ? '' : 's'} · {Math.ceil(remainingMs / 1000)}s
        left
      </span>
      <button
        type="button"
        onClick={undo}
        className="shrink-0 rounded-md bg-amber-500 px-2 py-1 text-xs font-semibold text-slate-950"
      >
        Undo
      </button>
    </div>
  );
}
