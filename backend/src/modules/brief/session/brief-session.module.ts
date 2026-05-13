import { Module } from '@nestjs/common';
import { BriefSessionService } from './brief-session.service';

@Module({
  providers: [BriefSessionService],
  exports: [BriefSessionService],
})
export class BriefSessionModule {}

