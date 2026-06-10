import { z } from 'zod';
import { MAX_SESSION_HISTORY, STORAGE_KEYS } from '@/shared/constants';
import { focusSessionSchema, runtimeStateSchema, type FocusSession } from '@/schemas/session';
import { blockedEventSchema, type BlockedEvent } from '@/schemas/events';
import { storageService } from './StorageService';

const sessionsArraySchema = z.array(focusSessionSchema);
const eventsArraySchema = z.array(blockedEventSchema);

export class SessionRepository {
  async getRuntimeState() {
    return storageService.get(STORAGE_KEYS.RUNTIME, runtimeStateSchema);
  }

  async saveRuntimeState(state: import('@/schemas/session').RuntimeState) {
    await storageService.set(STORAGE_KEYS.RUNTIME, state, runtimeStateSchema);
  }

  async getActiveSession(): Promise<FocusSession | null> {
    const runtime = await this.getRuntimeState();
    if (!runtime?.activeSessionId) return null;
    const sessions = await this.getAllSessions();
    return sessions.find((s) => s.sessionId === runtime.activeSessionId) ?? null;
  }

  async getAllSessions(): Promise<FocusSession[]> {
    const sessions = await storageService.get(STORAGE_KEYS.SESSIONS, sessionsArraySchema);
    return (sessions ?? []).map((s) => focusSessionSchema.parse(s));
  }

  async saveSession(session: FocusSession): Promise<void> {
    const sessions = await this.getAllSessions();
    const index = sessions.findIndex((s) => s.sessionId === session.sessionId);
    if (index >= 0) {
      sessions[index] = session;
    } else {
      sessions.unshift(session);
    }
    const pruned = sessions.slice(0, MAX_SESSION_HISTORY);
    await storageService.set(STORAGE_KEYS.SESSIONS, pruned, sessionsArraySchema);
  }

  async getSession(sessionId: string): Promise<FocusSession | null> {
    const sessions = await this.getAllSessions();
    return sessions.find((s) => s.sessionId === sessionId) ?? null;
  }

  async appendEvent(event: BlockedEvent): Promise<void> {
    const events = (await storageService.get(STORAGE_KEYS.EVENTS, eventsArraySchema)) ?? [];
    events.push(event);
    await storageService.set(STORAGE_KEYS.EVENTS, events, eventsArraySchema);
  }

  async getEventsForSession(sessionId: string): Promise<BlockedEvent[]> {
    const events = (await storageService.get(STORAGE_KEYS.EVENTS, eventsArraySchema)) ?? [];
    return events.filter((e) => e.sessionId === sessionId);
  }

  async pruneEventsForSession(sessionId: string): Promise<void> {
    const events = (await storageService.get(STORAGE_KEYS.EVENTS, eventsArraySchema)) ?? [];
    const filtered = events.filter((e) => e.sessionId !== sessionId);
    await storageService.set(STORAGE_KEYS.EVENTS, filtered, eventsArraySchema);
  }
}

export const sessionRepository = new SessionRepository();
