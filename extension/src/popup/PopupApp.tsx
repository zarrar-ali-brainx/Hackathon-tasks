import { useEffect } from 'react';
import { usePopupStore } from './store/usePopupStore';
import { WindowGroup } from './components/WindowGroup';
import { ConfirmBar } from './components/ConfirmBar';
import { UndoBanner } from './components/UndoBanner';
import { IncognitoNotice } from './components/IncognitoNotice';
import { LastWindowWarningModal } from './components/LastWindowWarningModal';
import { EmptyState } from './components/EmptyState';

export function PopupApp() {
  const loading = usePopupStore((s) => s.loading);
  const error = usePopupStore((s) => s.error);
  const suggestions = usePopupStore((s) => s.suggestions);
  const load = usePopupStore((s) => s.load);

  useEffect(() => {
    void load();
  }, [load]);

  const totalTabs = suggestions?.windows.reduce((sum, w) => sum + w.tabs.length, 0) ?? 0;

  return (
    <div className="flex w-[360px] flex-col">
      <header className="flex items-center justify-between px-3 py-2">
        <h1 className="text-sm font-semibold text-slate-100">Tab Hoarder Cleanup</h1>
        <button
          type="button"
          onClick={() => chrome.runtime.openOptionsPage()}
          className="text-xs text-slate-400 hover:text-amber-400"
        >
          Settings
        </button>
      </header>

      <IncognitoNotice />
      <UndoBanner />

      <div className="max-h-[420px] overflow-y-auto px-1">
        {loading && <p className="px-3 py-6 text-center text-xs text-slate-400">Scanning your tabs…</p>}

        {!loading && error && (
          <div className="px-3 py-6 text-center text-xs text-red-300">
            {error}
            <button type="button" onClick={() => void load()} className="mt-2 block w-full text-amber-400 underline">
              Try again
            </button>
          </div>
        )}

        {!loading && !error && (!suggestions || totalTabs === 0) && <EmptyState />}

        {!loading &&
          !error &&
          suggestions &&
          totalTabs > 0 &&
          suggestions.windows.map((group) => <WindowGroup key={group.windowId} group={group} />)}
      </div>

      {!loading && !error && suggestions && totalTabs > 0 && <ConfirmBar />}

      <LastWindowWarningModal />
    </div>
  );
}
