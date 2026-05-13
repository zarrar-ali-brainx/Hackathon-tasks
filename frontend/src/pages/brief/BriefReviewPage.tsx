import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { ParsedRequirements } from '../../services/briefApi';
import { getSessionSnapshot } from '../../services/briefApi';

function ListBlock({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">(none)</p>
      ) : (
        <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-slate-200">
          {items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function BriefReviewPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedRequirements | null>(null);
  const [raw, setRaw] = useState('');

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const snap = await getSessionSnapshot(sessionId);
        if (cancelled) return;
        setParsed(snap.parsedData);
        setRaw(snap.rawInput);
      } catch {
        if (!cancelled) setError('Could not load session.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  if (!sessionId) {
    return <p className="text-slate-400">Missing session id.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-white">Review</h1>
          <p className="mt-1 text-slate-400">Structured summary from the latest parse.</p>
        </div>
        <Link
          to={`/brief/${sessionId}/jira`}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Generate Jira view
        </Link>
      </div>

      {loading && <p className="text-slate-400">Loading…</p>}
      {error && (
        <p className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {!loading && !parsed && !error && (
        <p className="text-slate-400">No parsed data yet. Complete the clarify step first.</p>
      )}

      {!loading && parsed && (
        <div className="space-y-6 rounded-lg border border-slate-800 bg-slate-950/50 p-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Normalized input
            </h2>
            <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap rounded-md bg-slate-900 p-3 text-xs text-slate-300">
              {raw}
            </pre>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <ListBlock title="Features" items={parsed.features} />
            <ListBlock title="Actors" items={parsed.actors} />
            <ListBlock title="Goals" items={parsed.goals} />
            <ListBlock title="Constraints" items={parsed.constraints} />
          </div>
          <ListBlock title="Missing information" items={parsed.missing_information} />
        </div>
      )}
    </div>
  );
}
