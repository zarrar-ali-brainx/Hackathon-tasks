/**
 * Duplicate-detection key: scheme + host + path + query, with only the #fragment stripped.
 *
 * Deliberately exact-match, not fuzzy — this is what keeps "same base URL, different scroll
 * position" (should be flagged) distinct from "same base URL, different query" (should NOT be
 * flagged). Returns null for URLs that can't be parsed (e.g. chrome://, about:blank), which are
 * then never grouped as duplicates.
 */
export function normalizeUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}
