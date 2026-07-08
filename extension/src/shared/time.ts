const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Short, human-friendly duration label for reason text, e.g. "3d", "5h", "12m". */
export function formatIdleDuration(ms: number): string {
  if (ms >= DAY) return `${Math.floor(ms / DAY)}d`;
  if (ms >= HOUR) return `${Math.floor(ms / HOUR)}h`;
  if (ms >= MINUTE) return `${Math.floor(ms / MINUTE)}m`;
  return '<1m';
}

export function msToMinutes(ms: number): number {
  return Math.round(ms / MINUTE);
}

export function minutesToMs(minutes: number): number {
  return minutes * MINUTE;
}

export function msToHours(ms: number): number {
  return Math.round(ms / HOUR);
}

export function hoursToMs(hours: number): number {
  return hours * HOUR;
}

export function msToSeconds(ms: number): number {
  return Math.round(ms / 1000);
}

export function secondsToMs(seconds: number): number {
  return seconds * 1000;
}
