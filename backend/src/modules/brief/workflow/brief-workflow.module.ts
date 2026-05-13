import { Module } from '@nestjs/common';
import { BriefSessionModule } from '../session/brief-session.module';
import { BriefLlmModule } from '../llm/brief-llm.module';
import { BriefWorkflowController } from './brief-workflow.controller';
import { BriefWorkflowService } from './brief-workflow.service';

@Module({
  imports: [BriefSessionModule, BriefLlmModule],
  controllers: [BriefWorkflowController],
  providers: [BriefWorkflowService],
})
export class BriefWorkflowModule {}
