import { useCallback, useEffect, useState } from 'react';
import { sendMessage } from '@/messaging/MessageBus';
import type { MessageResponse } from '@/messaging/types';
import type { Preferences, Schedule, WhitelistEntry } from '@/schemas/settings';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function generateId() {
  return crypto.randomUUID();
}

export function OptionsApp() {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [newDomain, setNewDomain] = useState('');
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    const stateRes = await sendMessage<MessageResponse<{ preferences: Preferences }>>({
      type: 'FOCUS_GET_STATE',
    });
    if (stateRes.success) {
      setPrefs(stateRes.data.preferences);
    }
  }, []);

  useEffect(() => {
    async function init() {
      await load();
      const schedulesRes = await sendMessage<MessageResponse<Schedule[]>>({
        type: 'GET_SCHEDULES',
      });
      if (schedulesRes.success) setSchedules(schedulesRes.data);

      const whitelistRes = await sendMessage<MessageResponse<WhitelistEntry[]>>({
        type: 'GET_WHITELIST',
      });
      if (whitelistRes.success) setWhitelist(whitelistRes.data);
    }
    void init();
  }, [load]);

  const savePrefs = async (updated: Preferences) => {
    setPrefs(updated);
    await sendMessage({ type: 'PREFERENCES_UPDATED', payload: updated });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveSchedules = async (updated: Schedule[]) => {
    setSchedules(updated);
    await sendMessage({ type: 'SCHEDULE_UPDATED', payload: updated });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveWhitelist = async (updated: WhitelistEntry[]) => {
    setWhitelist(updated);
    await sendMessage({ type: 'WHITELIST_UPDATED', payload: updated });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const addSchedule = () => {
    const schedule: Schedule = {
      scheduleId: generateId(),
      name: 'Work Focus',
      enabled: true,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      windows: [
        { days: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '12:00' },
        { days: [1, 2, 3, 4, 5], startTime: '14:00', endTime: '18:00' },
      ],
    };
    void saveSchedules([...schedules, schedule]);
  };

  const addWhitelistDomain = () => {
    const domain = newDomain.trim().toLowerCase();
    if (!domain) return;
    if (whitelist.some((w) => w.domain === domain)) return;
    void saveWhitelist([
      ...whitelist,
      { domain, addedAt: new Date().toISOString() },
    ]);
    setNewDomain('');
  };

  if (!prefs) {
    return <div className="p-8 text-slate-400">Loading settings...</div>;
  }

  return (
    <div className="min-h-screen p-8 max-w-3xl mx-auto space-y-8">
      <header>
        <h1 className="text-2xl font-bold">Focus Mode Settings</h1>
        {saved && <p className="text-sm text-emerald-400 mt-1">Saved</p>}
      </header>

      <section className="space-y-4 rounded-xl bg-slate-900 p-6">
        <h2 className="text-lg font-semibold">Scoring Weights</h2>
        <div className="grid grid-cols-2 gap-4">
          {(['notification', 'permission', 'push', 'overlay'] as const).map((key) => (
            <label key={key} className="space-y-1 text-sm">
              <span className="text-slate-400 capitalize">{key}</span>
              <input
                type="number"
                min={1}
                value={prefs.scoringWeights[key]}
                onChange={(e) =>
                  void savePrefs({
                    ...prefs,
                    scoringWeights: {
                      ...prefs.scoringWeights,
                      [key]: Number(e.target.value),
                    },
                  })
                }
                className="w-full rounded bg-slate-800 px-3 py-2"
              />
            </label>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={prefs.showSummaryOnEnd}
            onChange={(e) =>
              void savePrefs({ ...prefs, showSummaryOnEnd: e.target.checked })
            }
          />
          Show summary when focus ends
        </label>
      </section>

      <section className="space-y-4 rounded-xl bg-slate-900 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Schedules</h2>
          <button
            type="button"
            onClick={addSchedule}
            className="text-sm bg-emerald-600 px-3 py-1 rounded hover:bg-emerald-500"
          >
            Add Schedule
          </button>
        </div>
        {schedules.length === 0 && (
          <p className="text-sm text-slate-500">No schedules configured.</p>
        )}
        {schedules.map((schedule) => (
          <div key={schedule.scheduleId} className="rounded-lg bg-slate-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <input
                value={schedule.name}
                onChange={(e) => {
                  const updated = schedules.map((s) =>
                    s.scheduleId === schedule.scheduleId
                      ? { ...s, name: e.target.value }
                      : s,
                  );
                  setSchedules(updated);
                }}
                onBlur={() => void saveSchedules(schedules)}
                className="bg-transparent font-medium"
              />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={schedule.enabled}
                  onChange={(e) => {
                    const updated = schedules.map((s) =>
                      s.scheduleId === schedule.scheduleId
                        ? { ...s, enabled: e.target.checked }
                        : s,
                    );
                    void saveSchedules(updated);
                  }}
                />
                Enabled
              </label>
            </div>
            {schedule.windows.map((window, i) => (
              <div key={i} className="text-sm text-slate-400 flex gap-2 flex-wrap">
                {window.days.map((d) => DAY_LABELS[d]).join(', ')}: {window.startTime} – {window.endTime}
              </div>
            ))}
          </div>
        ))}
      </section>

      <section className="space-y-4 rounded-xl bg-slate-900 p-6">
        <h2 className="text-lg font-semibold">Whitelist</h2>
        <p className="text-sm text-slate-500">
          Domains that are never blocked or tracked.
        </p>
        <div className="flex gap-2">
          <input
            value={newDomain}
            onChange={(e) => setNewDomain(e.target.value)}
            placeholder="gmail.com"
            className="flex-1 rounded bg-slate-800 px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={addWhitelistDomain}
            className="bg-emerald-600 px-4 py-2 rounded text-sm hover:bg-emerald-500"
          >
            Add
          </button>
        </div>
        <ul className="space-y-1">
          {whitelist.map((entry) => (
            <li key={entry.domain} className="flex justify-between text-sm py-1">
              <span>{entry.domain}</span>
              <button
                type="button"
                className="text-red-400 hover:text-red-300"
                onClick={() =>
                  void saveWhitelist(whitelist.filter((w) => w.domain !== entry.domain))
                }
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
