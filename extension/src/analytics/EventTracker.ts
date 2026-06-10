import { EVENT_DEDUPE_WINDOW_MS } from '@/shared/constants';
import type { EventCategory } from '@/schemas/events';

export class EventTracker {
  private recentKeys = new Set<string>();
  private lastCleanup = Date.now();

  shouldRecord(sessionId: string, domain: string, category: EventCategory): boolean {
    const bucket = Math.floor(Date.now() / EVENT_DEDUPE_WINDOW_MS);
    const key = `${sessionId}:${domain}:${category}:${bucket}`;

    if (this.recentKeys.has(key)) return false;

    this.recentKeys.add(key);
    this.cleanup();
    return true;
  }

  private cleanup(): void {
    const now = Date.now();
    if (now - this.lastCleanup < EVENT_DEDUPE_WINDOW_MS) return;
    this.recentKeys.clear();
    this.lastCleanup = now;
  }
}

export const eventTracker = new EventTracker();
