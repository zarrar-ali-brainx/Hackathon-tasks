import { useHealth } from '../hooks/useHealth';

export function ApiTestPage() {
  const { data, isPending, isError, error, refetch, isFetching } = useHealth();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-white">API test</h1>
      <p className="text-slate-400">
        Calls <code className="rounded bg-slate-800 px-1 py-0.5 text-indigo-300">GET /health</code>{' '}
        on the backend.
      </p>

      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
        {isPending && <p className="text-slate-400">Loading…</p>}
        {isError && (
          <div className="space-y-2 text-red-400">
            <p>Request failed. Is the backend running?</p>
            <p className="text-sm opacity-80">
              {error instanceof Error ? error.message : 'Unknown error'}
            </p>
          </div>
        )}
        {data && (
          <pre className="overflow-x-auto text-sm text-emerald-300">{JSON.stringify(data, null, 2)}</pre>
        )}
      </div>

      <button
        type="button"
        onClick={() => void refetch()}
        disabled={isFetching}
        className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {isFetching ? 'Refreshing…' : 'Refresh'}
      </button>
    </div>
  );
}
