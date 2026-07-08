/**
 * 0 below the idle threshold; 50 right at the threshold, saturating to 100 at 2x the threshold.
 * Idle time should be measured from last-activated, not from tab creation, by the caller.
 */
export function scoreIdle(idleMs: number, idleThresholdMs: number): number {
  if (idleMs < idleThresholdMs) return 0;
  const overshoot = (idleMs - idleThresholdMs) / idleThresholdMs;
  return Math.min(100, 50 + 50 * overshoot);
}
