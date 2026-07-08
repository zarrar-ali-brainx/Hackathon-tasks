import { usePopupStore } from '../store/usePopupStore';

export function LastWindowWarningModal() {
  const modal = usePopupStore((s) => s.modal);
  const cancelModal = usePopupStore((s) => s.cancelModal);
  const confirmCleanup = usePopupStore((s) => s.confirmCleanup);

  if (!modal) return null;

  const { impact } = modal;
  const windowCount = impact.willCloseWindowIds.length;

  const message = impact.willCloseAllOpenWindows
    ? 'This will close your only open window, which will exit Chrome. Closed tabs can still be restored with Undo, but only if you reopen Chrome within the undo window.'
    : `This will also close ${windowCount} window${windowCount > 1 ? 's' : ''} because no tabs would remain open in ${windowCount > 1 ? 'them' : 'it'}.`;

  return (
    <div className="fixed inset-0 z-10 flex items-center justify-center bg-black/70 p-4">
      <div className="w-full max-w-xs rounded-xl bg-slate-900 p-4 shadow-xl">
        <h3 className="mb-2 text-sm font-semibold text-slate-100">Heads up</h3>
        <p className="mb-4 text-xs text-slate-300">{message}</p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={cancelModal}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => confirmCleanup(true)}
            className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
          >
            Yes, close anyway
          </button>
        </div>
      </div>
    </div>
  );
}
