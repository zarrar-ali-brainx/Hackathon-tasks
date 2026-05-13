import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService) {
    const url =
      config.get<string>('DATABASE_URL')?.trim() ||
      config.get<string>('databaseUrl')?.trim();
    if (!url) {
      throw new Error(
        'DATABASE_URL is not set. From the `backend` folder, run: cp .env.example .env — then edit .env and set DATABASE_URL (see root README).',
      );
    }
    super({
      datasources: {
        db: { url },
      },
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
