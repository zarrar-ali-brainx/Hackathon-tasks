import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ClarifyingQuestion } from '../../services/briefApi';
import { processSession, submitAnswersBatch } from '../../services/briefApi';

type ChatLine = { role: 'assistant' | 'user'; text: string };

function TickIcon({ className }: { className?: string }) {
  return (
    <span
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${className ?? ''}`}
      aria-hidden
    >
      ✓
    </span>
  );
}

export function BriefClarifyPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ClarifyingQuestion[]>([]);
  const [status, setStatus] = useState<string>('collecting');
  const [chat, setChat] = useState<ChatLine[]>([]);
  /** Local choices for the current round only (submitted together in one API call). */
  const [localAnswers, setLocalAnswers] = useState<Record<string, string>>({});
  const [customDraft, setCustomDraft] = useState<Record<string, string>>({});
  const [submittingBatch, setSubmittingBatch] = useState(false);

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(localAnswers[q.id]?.trim())).length,
    [questions, localAnswers],
  );

  const allAnswered =
    questions.length > 0 && answeredCount === questions.length;

  const runProcess = useCallback(async () => {
    if (!sessionId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await processSession(sessionId);
      setStatus(res.status);
      setQuestions(res.questions);
      setLocalAnswers({});
      setCustomDraft({});
      if (res.questions.length === 0) {
        setChat((c) => [
          ...c,
          {
            role: 'assistant',
            text: 'No blocking clarifications. You can continue to the review step.',
          },
        ]);
      } else {
        setChat((c) => [
          ...c,
          {
            role: 'assistant',
            text: `I need ${res.questions.length} clarification(s). Choose an option for each (or a custom answer where allowed), then submit once for this round.`,
          },
        ]);
      }
    } catch (err: unknown) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    void runProcess();
  }, [runProcess]);

  async function submitBatch() {
    if (!sessionId || !allAnswered) return;
    setSubmittingBatch(true);
    setError(null);

    const summaryLines = questions.map((q) => {
      const a = localAnswers[q.id]?.trim() ?? '';
      return `• ${q.text}\n  → ${a}`;
    });
    const userBubble = `Submitted ${questions.length} answer(s):\n\n${summaryLines.join('\n\n')}`;

    const payload = questions.map((q) => ({
      questionId: q.id,
      answer: localAnswers[q.id]!.trim(),
    }));

    try {
      const res = await submitAnswersBatch(sessionId, payload);
      setChat((c) => [...c, { role: 'user', text: userBubble }]);
      setStatus(res.status);
      setQuestions(res.questions);
      setLocalAnswers({});
      setCustomDraft({});

      if (res.questions.length > 0) {
        setChat((c) => [
          ...c,
          {
            role: 'assistant',
            text: `Thanks. There are ${res.questions.length} more question(s) in this round — answer each, then submit again.`,
          },
        ]);
      } else {
        setChat((c) => [
          ...c,
          {
            role: 'assistant',
            text: 'All set — requirements look complete. Continue to review.',
          },
        ]);
      }
    } catch (err: unknown) {
      setError(extractError(err));
    } finally {
      setSubmittingBatch(false);
    }
  }

  function selectOption(q: ClarifyingQuestion, option: string) {
    setLocalAnswers((m) => ({ ...m, [q.id]: option }));
    setCustomDraft((d) => {
      const next = { ...d };
      delete next[q.id];
      return next;
    });
  }

  function applyCustom(q: ClarifyingQuestion) {
    if (!q.allowCustom) return;
    const v = (customDraft[q.id] ?? '').trim();
    if (!v) return;
    setLocalAnswers((m) => ({ ...m, [q.id]: v }));
  }

  if (!sessionId) {
    return <p className="text-slate-400">Missing session id.</p>;
  }

  return (
    <div className="space-y-6 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-white">Clarifications</h1>
          <p className="mt-1 text-slate-400">Session {sessionId}</p>
        </div>
        {status === 'ready' || status === 'done' ? (
          <Link
            to={`/brief/${sessionId}/review`}
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Continue to review
          </Link>
        ) : (
          <span className="rounded-lg bg-slate-800 px-3 py-1.5 text-sm text-slate-500">
            Continue to review (finish questions)
          </span>
        )}
      </div>

      <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Conversation
        </p>
        <div className="max-h-64 space-y-3 overflow-y-auto pr-1">
          {loading && <p className="text-sm text-slate-400">Running analysis…</p>}
          {!loading &&
            chat.map((line, i) => (
              <div
                key={`${i}-${line.text.slice(0, 24)}`}
                className={`flex ${line.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[90%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${
                    line.role === 'user'
                      ? 'bg-indigo-600 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-200'
                  }`}
                >
                  {line.text}
                </div>
              </div>
            ))}
        </div>
      </div>

      {error && (
        <p className="rounded-md border border-red-900/60 bg-red-950/40 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}

      {!loading && questions.length > 0 && (
        <>
          <p className="text-sm text-slate-400">
            <span className="font-medium text-slate-200">{answeredCount}</span> of{' '}
            <span className="font-medium text-slate-200">{questions.length}</span> answered
            locally — submit once when all show a check.
          </p>

          <div className="space-y-6">
            {questions.map((q, idx) => {
              const answered = Boolean(localAnswers[q.id]?.trim());
              const selected = localAnswers[q.id];

              return (
                <div
                  key={q.id}
                  className={`rounded-xl border bg-slate-900/40 p-4 transition-colors ${
                    answered ? 'border-emerald-700/60 ring-1 ring-emerald-900/40' : 'border-slate-800'
                  }`}
                >
                  <div className="flex gap-3">
                    <div className="pt-0.5">
                      {answered ? (
                        <TickIcon className="border-emerald-500/80 bg-emerald-950/80 text-emerald-400" />
                      ) : (
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-600 text-xs text-slate-500">
                          {idx + 1}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium leading-snug text-white">{q.text}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {answered ? 'Answer selected — change anytime before you submit the round.' : 'Pick one option below.'}
                      </p>

                      <div className="mt-4 flex flex-col gap-2">
                        {q.options.map((opt) => {
                          const isSelected =
                            selected?.trim().toLowerCase() === opt.trim().toLowerCase();
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={submittingBatch}
                              onClick={() => selectOption(q, opt)}
                              className={`flex w-full items-center gap-3 rounded-lg border px-3 py-3 text-left text-sm transition ${
                                isSelected
                                  ? 'border-indigo-500 bg-indigo-950/50 text-white shadow-sm shadow-indigo-950/40'
                                  : 'border-slate-700 bg-slate-950/80 text-slate-200 hover:border-slate-500 hover:bg-slate-900'
                              } disabled:opacity-50`}
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                                  isSelected
                                    ? 'border-indigo-400 bg-indigo-500 text-white'
                                    : 'border-slate-600 bg-transparent'
                                }`}
                                aria-hidden
                              >
                                {isSelected ? '✓' : ''}
                              </span>
                              <span className="min-w-0 flex-1 leading-snug">{opt}</span>
                            </button>
                          );
                        })}
                      </div>

                      {q.allowCustom && (
                        <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/50 p-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                            Or custom answer
                          </p>
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                            <input
                              value={customDraft[q.id] ?? ''}
                              onChange={(e) =>
                                setCustomDraft((d) => ({ ...d, [q.id]: e.target.value }))
                              }
                              placeholder="Type your answer…"
                              disabled={submittingBatch}
                              className="min-w-0 flex-1 rounded-md border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-600 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50"
                            />
                            <button
                              type="button"
                              disabled={submittingBatch}
                              onClick={() => applyCustom(q)}
                              className="shrink-0 rounded-md bg-slate-700 px-3 py-2 text-sm text-white hover:bg-slate-600 disabled:opacity-50"
                            >
                              Use custom answer
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {!loading && questions.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-10 border-t border-slate-800 bg-slate-950/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-4xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-400">
              {allAnswered ? (
                <span className="text-emerald-400/90">All questions answered — submit to run the next analysis pass.</span>
              ) : (
                <>Answer every question above, then submit this round in one step.</>
              )}
            </p>
            <button
              type="button"
              disabled={!allAnswered || submittingBatch}
              onClick={() => void submitBatch()}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submittingBatch ? 'Processing round…' : `Submit all ${questions.length} answer(s)`}
            </button>
          </div>
        </div>
      )}

      {!loading && status === 'ready' && questions.length === 0 && (
        <button
          type="button"
          onClick={() => navigate(`/brief/${sessionId}/review`)}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Go to review
        </button>
      )}
    </div>
  );
}

function extractError(err: unknown): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const data = (err as { response?: { data?: { message?: string | string[] } } }).response
      ?.data;
    const m = data?.message;
    if (Array.isArray(m)) return m.join(', ');
    if (typeof m === 'string') return m;
  }
  return 'Something went wrong';
}
