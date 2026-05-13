import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

/**
 * Optional MongoDB connection — separate from Prisma (SQL).
 * Enable with ENABLE_MONGODB=true and MONGODB_URI in `.env`.
 * REST `/users` still uses Prisma; use this module to build Mongo-specific features.
 */
@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('mongodbUri'),
      }),
      inject: [ConfigService],
    }),
  ],
})
export class MongooseConnectionModule {}
