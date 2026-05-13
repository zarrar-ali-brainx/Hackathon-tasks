import { Module } from '@nestjs/common';
import { BriefSessionModule } from '../session/brief-session.module';
import { BriefInputController } from './brief-input.controller';
import { BriefInputService } from './brief-input.service';

@Module({
  imports: [BriefSessionModule],
  controllers: [BriefInputController],
  providers: [BriefInputService],
})
export class BriefInputModule {}
