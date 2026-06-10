import { describe, expect, it } from 'vitest';
import {
  applyBlockedEvent,
  calculateSessionScore,
  getTopDomains,
} from '@/analytics/DistractionScorer';

describe('DistractionScorer', () => {
  it('applies weights per category', () => {
    const domains = applyBlockedEvent({}, 'youtube.com', 'notification');
    expect(domains['youtube.com'].notificationAttempts).toBe(1);
    expect(domains['youtube.com'].totalScore).toBe(5);
  });

  it('calculates session score', () => {
    const domains = applyBlockedEvent({}, 'a.com', 'notification');
    const withSecond = applyBlockedEvent(domains, 'b.com', 'permission');
    expect(calculateSessionScore(withSecond)).toBe(8);
  });

  it('ranks top domains', () => {
    let domains = applyBlockedEvent({}, 'youtube.com', 'notification');
    domains = applyBlockedEvent(domains, 'youtube.com', 'notification');
    domains = applyBlockedEvent(domains, 'facebook.com', 'push');
    const top = getTopDomains(domains);
    expect(top[0].domain).toBe('youtube.com');
    expect(top[0].count).toBe(2);
  });
});
