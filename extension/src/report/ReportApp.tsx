import { useEffect, useState } from 'react';
import { sendMessage } from '@/messaging/MessageBus';
import type { MessageResponse } from '@/messaging/types';
import type { FocusSession } from '@/schemas/session';
import { buildSessionReport, type SessionReport } from '@/analytics/ReportBuilder';

function getSessionIdFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get('sessionId');
}

export function ReportApp() {
  const [report, setReport] = useState<SessionReport | null>(null);
  const [history, setHistory] = useState<FocusSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const sessionId = getSessionIdFromUrl();

      if (sessionId) {
        const res = await sendMessage<MessageResponse<FocusSession | null>>({
          type: 'GET_SESSION',
          payload: { sessionId },
        });
        if (res.success && res.data) {
          setReport(buildSessionReport(res.data));
        }
      }

      const historyRes = await sendMessage<MessageResponse<FocusSession[]>>({
        type: 'GET_SESSION_HISTORY',
      });
      if (historyRes.success) {
        setHistory(historyRes.data.filter((s) => s.status === 'ended'));
      }

      setLoading(false);
    }
    void load();
  }, []);

  if (loading) {
    return <div className="p-8 text-slate-400">Loading report...</div>;
  }

  return (
    <div className="min-h-screen p-8 max-w-2xl mx-auto space-y-8">
      <h1 className="text-2xl font-bold">Focus Session Report</h1>

      {report ? (
        <section className="rounded-xl bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-400">Focus Duration</p>
              <p className="text-xl font-semibold text-emerald-400">{report.focusDuration}</p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Total Blocked</p>
              <p className="text-xl font-semibold">{report.totalBlocked}</p>
            </div>
            <div>
              <p className="text-sm text-slate-400">Distraction Score</p>
              <p className="text-xl font-semibold">{report.distractionScore}</p>
            </div>
          </div>

          <div>
            <h2 className="text-lg font-semibold mb-2">Top Distracting Sites</h2>
            {report.topSites.length === 0 ? (
              <p className="text-sm text-slate-500">No interruptions detected.</p>
            ) : (
              <ul className="space-y-2">
                {report.topSites.map((site) => (
                  <li
                    key={site.domain}
                    className="flex justify-between text-sm bg-slate-800 rounded px-3 py-2"
                  >
                    <span>{site.domain}</span>
                    <span className="text-slate-400">
                      {site.count} blocked · score {site.score}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      ) : (
        <p className="text-slate-500">Select a session from history below.</p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Session History</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No completed sessions yet.</p>
        ) : (
          <ul className="space-y-2">
            {history.map((session) => (
              <li key={session.sessionId}>
                <a
                  href={`?sessionId=${session.sessionId}`}
                  className="block rounded-lg bg-slate-900 px-4 py-3 hover:bg-slate-800 text-sm"
                >
                  <div className="flex justify-between">
                    <span>{new Date(session.startedAt).toLocaleString()}</span>
                    <span className="text-slate-400">
                      {session.blockedCount} blocked · score {session.distractionScore}
                    </span>
                  </div>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
