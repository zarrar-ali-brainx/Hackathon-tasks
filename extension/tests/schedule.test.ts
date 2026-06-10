import { describe, expect, it } from 'vitest';
import { shouldBeActiveFromSchedules } from '@/scheduler/ScheduleEvaluator';
import type { Schedule } from '@/schemas/settings';

const weekdaySchedule: Schedule = {
  scheduleId: '1',
  name: 'Work',
  enabled: true,
  timezone: 'UTC',
  windows: [{ days: [1, 2, 3, 4, 5], startTime: '09:00', endTime: '17:00' }],
};

describe('ScheduleEvaluator', () => {
  it('returns true during active window', () => {
    const monday10am = new Date('2026-06-08T10:00:00');
    expect(shouldBeActiveFromSchedules([weekdaySchedule], monday10am)).toBe(true);
  });

  it('returns false outside window', () => {
    const monday8am = new Date('2026-06-08T08:00:00');
    expect(shouldBeActiveFromSchedules([weekdaySchedule], monday8am)).toBe(false);
  });

  it('returns false when schedule disabled', () => {
    const disabled = { ...weekdaySchedule, enabled: false };
    const monday10am = new Date('2026-06-08T10:00:00');
    expect(shouldBeActiveFromSchedules([disabled], monday10am)).toBe(false);
  });
});
