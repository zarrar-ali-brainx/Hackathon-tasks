import { describe, it, expect } from 'vitest';
import { normalizeUrl } from '@/scoring/normalizeUrl';

describe('normalizeUrl', () => {
  it('strips only the fragment', () => {
    expect(normalizeUrl('https://example.com/article?id=1#section2')).toBe(
      normalizeUrl('https://example.com/article?id=1#section3'),
    );
  });

  it('treats different query strings as distinct pages', () => {
    expect(normalizeUrl('https://example.com/search?q=cats')).not.toBe(
      normalizeUrl('https://example.com/search?q=dogs'),
    );
  });

  it('treats different paths as distinct pages', () => {
    expect(normalizeUrl('https://example.com/a')).not.toBe(normalizeUrl('https://example.com/b'));
  });

  it('returns null for unparseable urls', () => {
    expect(normalizeUrl('not a url')).toBeNull();
    expect(normalizeUrl(undefined)).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });

  it('normalizes chrome:// urls consistently (still comparable, just not special-cased)', () => {
    expect(normalizeUrl('chrome://extensions/')).toBe(normalizeUrl('chrome://extensions/'));
  });
});
