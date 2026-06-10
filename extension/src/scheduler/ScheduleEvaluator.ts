import type { ManualOverride } from '@/schemas/session';
import type { Schedule } from '@/schemas/settings';
import { getCurrentDayIndex, getCurrentMinutes, parseTimeToMinutes } from '@/shared/time';

export type ScheduleAction = 'activate' | 'deactivate' | 'none';

export type ScheduleTransition = {
  action: ScheduleAction;
  at: Date;
  scheduleId?: string;
};

function isInWindow(day: number, minutes: number, schedule: Schedule): boolean {
  if (!schedule.enabled) return false;
  if (schedule.pauseUntil && new Date(schedule.pauseUntil) > new Date()) return false;

  for (const window of schedule.windows) {
    if (!window.days.includes(day)) continue;
    const start = parseTimeToMinutes(window.startTime);
    const end = parseTimeToMinutes(window.endTime);
    if (start <= end) {
      if (minutes >= start && minutes < end) return true;
    } else if (minutes >= start || minutes < end) {
      return true;
    }
  }
  return false;
}

export function shouldBeActiveFromSchedules(
  schedules: Schedule[],
  now = new Date(),
): boolean {
  const day = now.getDay();
  const minutes = now.getHours() * 60 + now.getMinutes();
  return schedules.some((s) => isInWindow(day, minutes, s));
}

export function getNextTransition(
  schedules: Schedule[],
  now = new Date(),
): ScheduleTransition | null {
  const candidates: ScheduleTransition[] = [];
  const day = getCurrentDayIndex();
  const minutes = getCurrentMinutes();
  const currentlyActive = shouldBeActiveFromSchedules(schedules, now);

  for (let offset = 0; offset < 7; offset++) {
    const checkDay = (day + offset) % 7;
    for (const schedule of schedules) {
      if (!schedule.enabled) continue;
      for (const window of schedule.windows) {
        if (!window.days.includes(checkDay)) continue;
        const start = parseTimeToMinutes(window.startTime);
        const end = parseTimeToMinutes(window.endTime);

        for (const [time, action] of [
          [start, 'activate'],
          [end, 'deactivate'],
        ] as const) {
          const transitionDate = new Date(now);
          transitionDate.setDate(now.getDate() + offset);
          transitionDate.setHours(Math.floor(time / 60), time % 60, 0, 0);

          if (offset === 0 && time <= minutes) continue;
          if (action === 'activate' || action === 'deactivate') {
            candidates.push({ action, at: transitionDate, scheduleId: schedule.scheduleId });
          }
        }
      }
    }
    if (candidates.length > 0) break;
  }

  if (candidates.length === 0) {
    if (currentlyActive) {
      return { action: 'deactivate', at: new Date(now.getTime() + 60_000) };
    }
    return null;
  }

  candidates.sort((a, b) => a.at.getTime() - b.at.getTime());
  return candidates[0];
}

export function resolveManualOverride(
  override: ManualOverride | undefined,
  scheduleSaysActive: boolean,
  now = new Date(),
): { forceOn: boolean; forceOff: boolean } {
  if (!override) return { forceOn: false, forceOff: false };

  if (override.until && new Date(override.until) < now) {
    return { forceOn: false, forceOff: false };
  }

  if (override.type === 'force_off') {
    return { forceOn: false, forceOff: true };
  }

  if (override.type === 'force_on') {
    return { forceOn: true, forceOff: false };
  }

  return { forceOn: false, forceOff: scheduleSaysActive };
}
