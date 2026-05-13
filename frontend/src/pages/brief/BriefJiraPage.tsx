import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { JiraNode } from '../../services/briefApi';
import { downloadBriefDocx, downloadBriefPdf, getFinalJira } from '../../services/briefApi';

const TYPE_STYLES: Record<
  JiraNode['type'],
  { border: string; badge: string; short: string }
> = {
  epic: {
    border: 'border-l-violet-500',
    badge: 'border border-violet-500/50 bg-violet-950/80 text-violet-200',
    short: 'Epic',
  },
  story: {
    border: 'border-l-sky-500',
    badge: 'border border-sky-500/50 bg-sky-950/80 text-sky-200',
    short: 'Story',
  },
  task: {
    border: 'border-l-amber-500',
    badge: 'border border-amber-500/50 bg-amber-950/80 text-amber-200',
    short: 'Task',
  },
  subtask: {
    border: 'border-l-slate-500',
    badge: 'border border-slate-600 bg-slate-800/90 text-slate-300',
    short: 'Sub',
  },
};

function countNodes(node: JiraNode): Record<JiraNode['type'], number> {
  const c = { epic: 0, story: 0, task: 0, subtask: 0 };
  const walk = (n: JiraNode) => {
    c[n.type] += 1;
    n.children?.forEach(walk);
  };
  walk(node);
  return c;
}

function JiraTreeNode({ node, depth }: { node: JiraNode; depth: number }) {
  const [open, setOpen] = useState(true);
  const kids = node.children?.length ? node.children : null;
  const styles = TYPE_STYLES[node.type];
  const pad = Math.min(depth, 8) * 4;

  return (
    <div className="select-text" style={{ marginLeft: depth > 0 ? pad : 0 }}>
      <div
        className={`relative overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/50 shadow-sm ${styles.border} border-l-[4px] pl-4 pr-3 py-3 transition hover:border-slate-700`}
      >
        <div className="flex gap-2">
          {kids ? (
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
              className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-700 bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-white"
              title={open ? 'Collapse nested items' : 'Expand nested items'}
            >
              <span className="text-xs font-bold" aria-hidden>
                {open ? '▼' : '▶'}
              </span>
            </button>
          ) : (
            <span className="w-8 shrink-0" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${styles.badge}`}
              >
                {styles.short}
              </span>
              {node.key ? (
                <code className="rounded bg-slate-950 px-1.5 py-0.5 text-[11px] text-slate-400">
                  {node.key}
                </code>
              ) : null}
            </div>
            <h3 className="mt-1.5 text-base font-semibold leading-snug text-white">{node.title}</h3>
            {node.description ? (
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{node.description}</p>
            ) : null}
          </div>
        </div>
      </div>

      {kids && open ? (
        <ul className="mt-2 space-y-2 border-l border-slate-800/80 pl-3 md:pl-4">
          {kids.map((c, i) => (
            <li key={`${depth}-${i}-${c.title.slice(0, 24)}`} className="list-none">
              <JiraTreeNode node={c} depth={depth + 1} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function BriefJiraPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [jira, setJira] = useState<JiraNode | null>(null);
  const [exporting, setExporting] = useState<'docx' | 'pdf' | null>(null);

  const counts = useMemo(() => (jira ? countNodes(jira) : null), [jira]);

  const load = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await getFinalJira(sessionId);
      setJira(res.jira);
    } catch (err: unknown) {
      setJira(null);
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onExport(kind: 'docx' | 'pdf') {
    if (!sessionId) return;
    setExporting(kind);
    setError(null);
    try {
      if (kind === 'docx') await downloadBriefDocx(sessionId);
      else await downloadBriefPdf(sessionId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : extractError(err));
    } finally {
      setExporting(null);
    }
  }

  if (!sessionId) {
    return <p className="text-slate-400">Missing session id.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Jira-style breakdown</h1>
          <p className="mt-1 max-w-xl text-slate-400">
            Epic → stories → tasks → subtasks. Use the chevrons to collapse deep branches. Export
            matches what you see in the tree.
          </p>
          {counts && (
            <dl className="mt-3 flex flex-wrap gap-3 text-xs text-slate-500">
              <div>
                <dt className="sr-only">Epics</dt>
                <dd>
                  <span className="text-violet-400/90">{counts.epic}</span> epic
                </dd>
              </div>
              <div>
                <dt className="sr-only">Stories</dt>
                <dd>
                  <span className="text-sky-400/90">{counts.story}</span> stories
                </dd>
              </div>
              <div>
                <dt className="sr-only">Tasks</dt>
                <dd>
                  <span className="text-amber-400/90">{counts.task}</span> tasks
                </dd>
              </div>
              <div>
                <dt className="sr-only">Subtasks</dt>
                <dd>
                  <span className="text-slate-400">{counts.subtask}</span> subtasks
                </dd>
              </div>
            </dl>
          )}
        </div>
        <div className="flex flex-shrink-0 flex-wrap gap-2">
          <Link
            to={`/brief/${sessionId}/review`}
            className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
          >
            Back to review
          </Link>
          <button
            type="button"
            disabled={!jira || exporting !== null}
            onClick={() => void onExport('docx')}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting === 'docx' ? 'Preparing…' : 'Export DOCX'}
          </button>
          <button
            type="button"
            disabled={!jira || exporting !== null}
            onClick={() => void onExport('pdf')}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {exporting === 'pdf' ? 'Preparing…' : 'Export PDF'}
          </button>
        </div>
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/40 px-3 py-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-400">Legend:</span>{' '}
        <span className="text-violet-300">Epic</span>
        {' · '}
        <span className="text-sky-300">Story</span>
        {' · '}
        <span className="text-amber-300">Task</span>
        {' · '}
        <span className="text-slate-400">Subtask</span>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-slate-400">
          <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-slate-600 border-t-indigo-500" />
          Generating breakdown…
        </div>
      )}
      {error && (
        <div className="space-y-2">
          <p className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-md bg-slate-800 px-3 py-1.5 text-sm text-white hover:bg-slate-700"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && jira && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/30 p-4 md:p-6">
          <JiraTreeNode node={jira} depth={0} />
        </div>
      )}
    </div>
  );
}

function extractError(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const r = err as {
      response?: { data?: { message?: string | string[] }; status?: number };
    };
    const m = r.response?.data?.message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string') return m;
    if (r.response?.status === 409) {
      return 'Requirements are not ready yet. Finish clarifications first.';
    }
  }
  return 'Something went wrong';
}
