import { useCallback, useEffect, useState } from 'react';
import { sendMessage } from '@/messaging/MessageBus';
import type { FocusState } from '@/messaging/types';
import type { MessageResponse } from '@/messaging/types';

export function PopupApp() {
  const [state, setState] = useState<FocusState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await sendMessage<MessageResponse<FocusState>>({ type: 'FOCUS_GET_STATE' });
      if (res.success) {
        setState(res.data);
        setError(null);
      } else {
        setError(res.error);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load state');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleToggle = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await sendMessage<MessageResponse<FocusState>>({ type: 'FOCUS_TOGGLE' });
      if (res.success) {
        setState(res.data);
      } else {
        setError(res.error);
        if (res.error.includes('permission')) {
          await sendMessage({ type: 'REQUEST_HOST_PERMISSION' });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Toggle failed');
    } finally {
      setLoading(false);
    }
  };

  if (loading && !state) {
    return (
      <div className="w-72 p-4 text-sm text-slate-400">Loading...</div>
    );
  }

  const active = state?.focusActive ?? false;

  return (
    <div className="w-72 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Focus Mode</h1>
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded-full ${
            active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-400'
          }`}
        >
          {active ? 'ON' : 'OFF'}
        </span>
      </div>

      <button
        type="button"
        onClick={() => void handleToggle()}
        disabled={loading}
        className={`w-full py-2.5 rounded-lg font-medium transition-colors ${
          active
            ? 'bg-red-600 hover:bg-red-500 text-white'
            : 'bg-emerald-600 hover:bg-emerald-500 text-white'
        } disabled:opacity-50`}
      >
        {loading ? '...' : active ? 'Turn Off Focus' : 'Turn On Focus'}
      </button>

      {active && state?.session && (
        <div className="rounded-lg bg-slate-900 p-3 space-y-1 text-sm">
          <p className="text-slate-400">Blocked this session</p>
          <p className="text-2xl font-bold text-emerald-400">{state.blockedCount}</p>
          <p className="text-xs text-slate-500">
            Score: {state.session.distractionScore}
          </p>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}

      <div className="flex gap-2 text-xs">
        <button
          type="button"
          className="text-slate-400 hover:text-slate-200 underline"
          onClick={() => chrome.runtime.openOptionsPage()}
        >
          Settings
        </button>
        <button
          type="button"
          className="text-slate-400 hover:text-slate-200 underline"
          onClick={() => {
            const url = chrome.runtime.getURL('src/report/index.html');
            void chrome.tabs.create({ url });
          }}
        >
          History
        </button>
      </div>

      <p className="text-[10px] text-slate-600">
        Shortcut: Ctrl+Shift+F (Cmd+Shift+F on Mac)
      </p>
    </div>
  );
}
