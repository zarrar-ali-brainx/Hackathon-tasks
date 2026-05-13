import type { ClarifyingQuestion } from '../session/brief-session.types';

export type AmbiguityRawQuestion = Omit<ClarifyingQuestion, 'id'>;

/** Normalize for fuzzy duplicate detection. */
export function normalizeQuestionFingerprint(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenSet(s: string): Set<string> {
  const norm = normalizeQuestionFingerprint(s);
  const words = norm.split(' ').filter((w) => w.length > 2);
  return new Set(words);
}

/** 0–1 similarity from token overlap (cheap proxy for “same intent”). */
export function questionSimilarity(a: string, b: string): number {
  const A = tokenSet(a);
  const B = tokenSet(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) {
    if (B.has(t)) inter += 1;
  }
  return inter / Math.min(A.size, B.size);
}

export function isNearDuplicateOfAny(
  questionText: string,
  priorTexts: string[],
  threshold: number,
): boolean {
  const n = normalizeQuestionFingerprint(questionText);
  for (const p of priorTexts) {
    if (!p.trim()) continue;
    const pn = normalizeQuestionFingerprint(p);
    if (n === pn) return true;
    if (questionSimilarity(questionText, p) >= threshold) return true;
    if (n.length > 36 && pn.length > 36) {
      const a = n.slice(0, 56);
      const b = pn.slice(0, 56);
      if (n.includes(b) || pn.includes(a)) return true;
    }
  }
  return false;
}

/** Drop questions that repeat the same intent within the current LLM batch. */
export function dedupeWithinBatch(questions: AmbiguityRawQuestion[]): AmbiguityRawQuestion[] {
  const out: AmbiguityRawQuestion[] = [];
  const keptTexts: string[] = [];
  const batchThreshold = 0.72;
  for (const q of questions) {
    if (isNearDuplicateOfAny(q.text, keptTexts, batchThreshold)) continue;
    out.push(q);
    keptTexts.push(q.text);
  }
  return out;
}

/** Remove questions that re-ask topics already clarified (same or paraphrased). */
export function filterAgainstPriorQuestions(
  questions: AmbiguityRawQuestion[],
  priorQuestionTexts: string[],
  threshold: number,
): AmbiguityRawQuestion[] {
  if (!priorQuestionTexts.length) return questions;
  return questions.filter(
    (q) => !isNearDuplicateOfAny(q.text, priorQuestionTexts, threshold),
  );
}

export function capQuestionCount(
  questions: AmbiguityRawQuestion[],
  max: number,
): AmbiguityRawQuestion[] {
  if (max <= 0) return questions;
  return questions.slice(0, max);
}
