import { intervalToDuration } from 'date-fns';

export function formatDurationMs(ms: number): string {
  const duration = intervalToDuration({ start: 0, end: ms });
  const parts: string[] = [];
  if (duration.hours) parts.push(`${duration.hours}h`);
  if (duration.minutes) parts.push(`${duration.minutes}m`);
  if (!duration.hours && duration.seconds) parts.push(`${duration.seconds}s`);
  if (parts.length === 0) return '0s';
  return parts.join(' ');
}

export function formatDurationBetween(start: string, end: string): string {
  return formatDurationMs(new Date(end).getTime() - new Date(start).getTime());
}

export function parseTimeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

export function getCurrentDayIndex(): number {
  return new Date().getDay();
}

export function getCurrentMinutes(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}
