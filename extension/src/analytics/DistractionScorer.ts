import type { EventCategory } from '@/schemas/events';
import type { DomainMetrics } from '@/schemas/session';
import type { ScoringWeights } from '@/schemas/settings';
import { DEFAULT_SCORING_WEIGHTS } from '@/shared/constants';

const categoryToMetricKey: Record<
  EventCategory,
  keyof Omit<DomainMetrics, 'totalScore'>
> = {
  notification: 'notificationAttempts',
  permission: 'permissionRequests',
  push: 'pushAttempts',
  overlay: 'overlayDetections',
  distraction: 'distractionDetections',
};

export function getWeightForCategory(
  category: EventCategory,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS,
): number {
  return weights[category] ?? 1;
}

export function applyBlockedEvent(
  domains: Record<string, DomainMetrics>,
  domain: string,
  category: EventCategory,
  weights: ScoringWeights = DEFAULT_SCORING_WEIGHTS,
): Record<string, DomainMetrics> {
  const current = domains[domain] ?? {
    notificationAttempts: 0,
    permissionRequests: 0,
    pushAttempts: 0,
    overlayDetections: 0,
    distractionDetections: 0,
    totalScore: 0,
  };

  const metricKey = categoryToMetricKey[category];
  const weight = getWeightForCategory(category, weights);

  return {
    ...domains,
    [domain]: {
      ...current,
      [metricKey]: current[metricKey] + 1,
      totalScore: current.totalScore + weight,
    },
  };
}

export function calculateSessionScore(domains: Record<string, DomainMetrics>): number {
  return Object.values(domains).reduce((sum, d) => sum + d.totalScore, 0);
}

export function getTopDomains(
  domains: Record<string, DomainMetrics>,
  limit = 5,
): Array<{ domain: string; count: number; score: number }> {
  return Object.entries(domains)
    .map(([domain, metrics]) => ({
      domain,
      count:
        metrics.notificationAttempts +
        metrics.permissionRequests +
        metrics.pushAttempts +
        metrics.overlayDetections,
      score: metrics.totalScore,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}
