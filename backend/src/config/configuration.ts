export default () => ({
  port: parseInt(process.env.PORT ?? '3000', 10),
  enableDatabase: process.env.ENABLE_DATABASE === 'true',
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  enableMongodb: process.env.ENABLE_MONGODB === 'true',
  mongodbUri: process.env.MONGODB_URI ?? '',
});
