import { useEffect, useState } from 'react';
import { sendMessage } from '@/messaging/MessageBus';
import type { Settings } from '@/schemas/settings';
import type { IncognitoInfoData } from '@/messaging/types';
import { hoursToMs, msToHours, minutesToMs, msToMinutes, secondsToMs, msToSeconds } from '@/shared/time';
import { MIN_UNDO_WINDOW_MS } from '@/shared/constants';

export function OptionsApp() {
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [incognito, setIncognito] = useState<IncognitoInfoData | null>(null);

  const [idleHours, setIdleHours] = useState(72);
  const [graceMinutes, setGraceMinutes] = useState(10);
  const [undoSeconds, setUndoSeconds] = useState(60);
  const [duplicateDetectionEnabled, setDuplicateDetectionEnabled] = useState(true);
  const [badgeEnabled, setBadgeEnabled] = useState(true);

  useEffect(() => {
    void (async () => {
      const [settingsRes, incognitoRes] = await Promise.all([
        sendMessage<Settings>({ type: 'GET_SETTINGS' }),
        sendMessage<IncognitoInfoData>({ type: 'GET_INCOGNITO_INFO' }),
      ]);
      if (settingsRes.success) {
        setIdleHours(msToHours(settingsRes.data.idleThresholdMs));
        setGraceMinutes(msToMinutes(settingsRes.data.minTabAgeMs));
        setUndoSeconds(msToSeconds(settingsRes.data.undoWindowMs));
        setDuplicateDetectionEnabled(settingsRes.data.duplicateDetectionEnabled);
        setBadgeEnabled(settingsRes.data.badgeEnabled);
      }
      if (incognitoRes.success) setIncognito(incognitoRes.data);
      setLoading(false);
    })();
  }, []);

  async function handleSave() {
    setSaved(false);
    const settings: Settings = {
      idleThresholdMs: hoursToMs(Math.max(1, idleHours)),
      minTabAgeMs: minutesToMs(Math.max(0, graceMinutes)),
      undoWindowMs: Math.max(MIN_UNDO_WINDOW_MS, secondsToMs(undoSeconds)),
      duplicateDetectionEnabled,
      badgeEnabled,
    };
    await sendMessage({ type: 'SAVE_SETTINGS', payload: settings });
    setUndoSeconds(msToSeconds(settings.undoWindowMs));
    setSaved(true);
  }

  if (loading) {
    return <div className="mx-auto max-w-md p-6 text-sm text-slate-400">Loading settings…</div>;
  }

  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="mb-4 text-lg font-semibold text-slate-100">Tab Hoarder Cleanup Assistant — Settings</h1>

      <div className="space-y-5">
        <Field label="Idle threshold" hint="How long a tab must go unfocused before it's considered stale.">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={idleHours}
              onChange={(e) => setIdleHours(Number(e.target.value))}
              className="w-24 rounded-md bg-slate-800 px-2 py-1 text-sm text-slate-100"
            />
            <span className="text-sm text-slate-400">hours ({(idleHours / 24).toFixed(1)} days)</span>
          </div>
        </Field>

        <Field label="Grace period" hint="Brand-new tabs younger than this are never suggested, even as duplicates.">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={graceMinutes}
              onChange={(e) => setGraceMinutes(Number(e.target.value))}
              className="w-24 rounded-md bg-slate-800 px-2 py-1 text-sm text-slate-100"
            />
            <span className="text-sm text-slate-400">minutes</span>
          </div>
        </Field>

        <Field label="Undo duration" hint="How long Undo stays available after a cleanup (minimum 60s).">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={60}
              value={undoSeconds}
              onChange={(e) => setUndoSeconds(Number(e.target.value))}
              className="w-24 rounded-md bg-slate-800 px-2 py-1 text-sm text-slate-100"
            />
            <span className="text-sm text-slate-400">seconds</span>
          </div>
        </Field>

        <Field label="Duplicate detection" hint="Flag tabs with the exact same URL (ignoring #fragment) as duplicates.">
          <Toggle checked={duplicateDetectionEnabled} onChange={setDuplicateDetectionEnabled} />
        </Field>

        <Field label="Badge count" hint="Show the number of suggested tabs on the toolbar icon.">
          <Toggle checked={badgeEnabled} onChange={setBadgeEnabled} />
        </Field>

        <Field label="Incognito access" hint="Chrome requires enabling this manually — the extension cannot request it.">
          <div className="flex items-center gap-2 text-sm">
            <span className={incognito?.allowed ? 'text-emerald-400' : 'text-amber-400'}>
              {incognito?.allowed ? 'Allowed' : 'Not allowed'}
            </span>
            {!incognito?.allowed && (
              <button
                type="button"
                onClick={() => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` })}
                className="text-amber-400 underline"
              >
                Open extension settings
              </button>
            )}
          </div>
        </Field>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void handleSave()}
          className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-medium text-slate-950"
        >
          Save
        </button>
        {saved && <span className="text-sm text-emerald-400">Saved</span>}
      </div>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label className="text-sm font-medium text-slate-200">{label}</label>
      </div>
      {children}
      <p className="mt-1 text-xs text-slate-500">{hint}</p>
    </div>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`h-6 w-11 rounded-full transition-colors ${checked ? 'bg-amber-500' : 'bg-slate-700'}`}
    >
      <span
        className={`block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform ${checked ? 'translate-x-5' : ''}`}
      />
    </button>
  );
}
