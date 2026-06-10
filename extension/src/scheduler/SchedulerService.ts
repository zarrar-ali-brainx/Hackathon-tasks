import { ALARM_NAMES } from '@/shared/constants';
import type { ManualOverride } from '@/schemas/session';
import { settingsRepository } from '@/storage/SettingsRepository';
import { getNextTransition, shouldBeActiveFromSchedules } from './ScheduleEvaluator';

export class SchedulerService {
  private onTransition?: (action: 'activate' | 'deactivate') => Promise<void>;

  setTransitionHandler(handler: (action: 'activate' | 'deactivate') => Promise<void>) {
    this.onTransition = handler;
  }

  async reschedule(): Promise<void> {
    const schedules = await settingsRepository.getSchedules();
    const next = getNextTransition(schedules);
    await chrome.alarms.clear(ALARM_NAMES.NEXT_TRANSITION);

    if (next) {
      await chrome.alarms.create(ALARM_NAMES.NEXT_TRANSITION, { when: next.at.getTime() });
    }
  }

  async evaluateNow(manualOverride?: ManualOverride): Promise<'activate' | 'deactivate' | null> {
    const schedules = await settingsRepository.getSchedules();
    const scheduleActive = shouldBeActiveFromSchedules(schedules);

    if (manualOverride?.type === 'force_off') {
      if (manualOverride.until && new Date(manualOverride.until) < new Date()) {
        return scheduleActive ? 'activate' : null;
      }
      return null;
    }

    if (manualOverride?.type === 'force_on') {
      return 'activate';
    }

    return scheduleActive ? 'activate' : 'deactivate';
  }

  async handleAlarm(alarmName: string): Promise<void> {
    if (alarmName !== ALARM_NAMES.NEXT_TRANSITION) return;

    const schedules = await settingsRepository.getSchedules();
    const next = getNextTransition(schedules);
    const scheduleActive = shouldBeActiveFromSchedules(schedules);

    if (this.onTransition) {
      await this.onTransition(scheduleActive ? 'activate' : 'deactivate');
    }

    if (next) {
      await chrome.alarms.create(ALARM_NAMES.NEXT_TRANSITION, { when: next.at.getTime() });
    }
  }

  setupAlarmListener(): void {
    chrome.alarms.onAlarm.addListener((alarm) => {
      void this.handleAlarm(alarm.name);
    });
  }
}

export const schedulerService = new SchedulerService();
