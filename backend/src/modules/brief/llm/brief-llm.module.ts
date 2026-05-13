import { Module } from '@nestjs/common';
import { BriefLlmService } from './brief-llm.service';

@Module({
  providers: [BriefLlmService],
  exports: [BriefLlmService],
})
export class BriefLlmModule {}
