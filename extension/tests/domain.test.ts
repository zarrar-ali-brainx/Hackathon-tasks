import { describe, expect, it } from 'vitest';
import { extractDomain, isWhitelisted } from '@/shared/domain';

describe('extractDomain', () => {
  it('extracts simple domains', () => {
    expect(extractDomain('https://youtube.com/watch')).toBe('youtube.com');
  });

  it('extracts subdomains to registrable domain', () => {
    expect(extractDomain('https://www.facebook.com/page')).toBe('facebook.com');
  });
});

describe('isWhitelisted', () => {
  it('matches exact and subdomain entries', () => {
    expect(isWhitelisted('gmail.com', ['gmail.com'])).toBe(true);
    expect(isWhitelisted('mail.gmail.com', ['gmail.com'])).toBe(true);
    expect(isWhitelisted('youtube.com', ['gmail.com'])).toBe(false);
  });
});
