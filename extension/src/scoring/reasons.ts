import type { Reason } from './types';
import { formatIdleDuration } from '@/shared/time';

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function buildReasons(params: {
  idleMs: number;
  idleThresholdMs: number;
  duplicateGroupOtherCount: number;
  canonicalTitle?: string;
}): Reason[] {
  const { idleMs, idleThresholdMs, duplicateGroupOtherCount, canonicalTitle } = params;
  const reasons: Reason[] = [];

  if (idleMs >= idleThresholdMs) {
    reasons.push({ code: 'idle', label: `Idle ${formatIdleDuration(idleMs)}` });
  }

  if (duplicateGroupOtherCount === 1 && canonicalTitle) {
    reasons.push({ code: 'duplicate', label: `Duplicate of tab "${truncate(canonicalTitle, 24)}"` });
  } else if (duplicateGroupOtherCount > 1) {
    reasons.push({ code: 'duplicate', label: `Duplicate of ${duplicateGroupOtherCount} other tabs` });
  }

  return reasons;
}

export function formatReasonText(reasons: Reason[]): string {
  return reasons.map((r) => r.label).join(' · ');
}
