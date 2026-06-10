import type { FocusSession } from '@/schemas/session';
import type { BlockedEvent } from '@/schemas/events';
import type { Preferences, Schedule, WhitelistEntry } from '@/schemas/settings';

export type FocusState = {
  focusActive: boolean;
  session: FocusSession | null;
  blockedCount: number;
  preferences: Preferences;
};

export type Message =
  | { type: 'FOCUS_TOGGLE' }
  | { type: 'FOCUS_GET_STATE' }
  | { type: 'FOCUS_STATE_CHANGED'; payload: FocusState }
  | { type: 'BLOCKED_EVENT'; payload: Omit<BlockedEvent, 'sessionId' | 'eventId'> & { url?: string } }
  | { type: 'SCHEDULE_UPDATED'; payload: Schedule[] }
  | { type: 'WHITELIST_UPDATED'; payload: WhitelistEntry[] }
  | { type: 'PREFERENCES_UPDATED'; payload: Preferences }
  | { type: 'SESSION_ENDED'; payload: FocusSession }
  | { type: 'REQUEST_HOST_PERMISSION' }
  | { type: 'GET_SESSION'; payload: { sessionId: string } }
  | { type: 'GET_SESSION_HISTORY' }
  | { type: 'GET_SCHEDULES' }
  | { type: 'GET_WHITELIST' }
  | { type: 'SESSION_HISTORY'; payload: FocusSession[] }
  | { type: 'SESSION_DATA'; payload: FocusSession | null };

export type MessageResponse<T = unknown> =
  | { success: true; data: T }
  | { success: false; error: string };
