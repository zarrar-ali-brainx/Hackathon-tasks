import type { FocusSession } from '@/schemas/session';
import { formatDurationBetween } from '@/shared/time';
import { getTopDomains } from './DistractionScorer';

export type SessionReport = {
  sessionId: string;
  focusDuration: string;
  totalBlocked: number;
  distractionScore: number;
  topSites: Array<{ domain: string; count: number; score: number }>;
  domains: FocusSession['domains'];
};

export function buildSessionReport(session: FocusSession): SessionReport {
  const endedAt = session.endedAt ?? new Date().toISOString();
  return {
    sessionId: session.sessionId,
    focusDuration: formatDurationBetween(session.startedAt, endedAt),
    totalBlocked: session.blockedCount,
    distractionScore: session.distractionScore,
    topSites: getTopDomains(session.domains),
    domains: session.domains,
  };
}
