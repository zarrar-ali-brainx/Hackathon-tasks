import { existsSync } from 'fs';
import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { HealthModule } from './common/health/health.module';
import { PrismaModule } from './database/prisma/prisma.module';
import { UserModule } from './modules/user/user.module';
import { MongooseConnectionModule } from './database/mongoose/mongoose-connection.module';

const enableDatabase = process.env.ENABLE_DATABASE === 'true';
const optionalDatabase = enableDatabase ? [PrismaModule, UserModule] : [];
const optionalMongo =
  process.env.ENABLE_MONGODB === 'true'
    ? [MongooseConnectionModule]
    : [];

const backendRoot = join(__dirname, '..');
const envCandidates = [join(backendRoot, '.env'), join(backendRoot, '.ENV'), '.env'];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      envFilePath: envCandidates.filter((p) => p === '.env' || existsSync(p)),
    }),
    ...optionalDatabase,
    ...optionalMongo,
    HealthModule,
  ],
})
export class AppModule {}
