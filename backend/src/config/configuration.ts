export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  enableMongodb: process.env.ENABLE_MONGODB === 'true',
  mongodbUri: process.env.MONGODB_URI ?? '',
  enablePrisma: process.env.ENABLE_PRISMA !== 'false',
  openaiApiKey: process.env.OPENAI_API_KEY ?? '',
  openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4.1-mini',
  /** If model-reported overall_confidence is >= this (0–1), skip new questions for this pass. */
  ambiguityConfidenceClearThreshold: parseFloat(
    process.env.AMBIGUITY_CONFIDENCE_CLEAR_THRESHOLD ?? '0.78',
  ),
  /** Hard cap on clarifying questions per round (after dedupe). */
  ambiguityMaxQuestionsPerRound: parseInt(
    process.env.AMBIGUITY_MAX_QUESTIONS_PER_ROUND ?? '6',
    10,
  ),
  /** Fuzzy dedupe vs prior questions (0–1, higher = stricter). */
  ambiguityPriorDedupeSimilarity: parseFloat(
    process.env.AMBIGUITY_PRIOR_DEDUPE_SIMILARITY ?? '0.62',
  ),
});
