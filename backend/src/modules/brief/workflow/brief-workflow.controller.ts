import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  StreamableFile,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { BriefWorkflowService } from './brief-workflow.service';
import { SubmitAnswerDto } from './dto/submit-answer.dto';
import { SubmitAnswersDto } from './dto/submit-answers.dto';

@ApiTags('session')
@Controller('session')
export class BriefWorkflowController {
  constructor(private readonly workflow: BriefWorkflowService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Get session snapshot (for UI hydration)' })
  getSnapshot(@Param('id') id: string) {
    return this.workflow.getSnapshot(id);
  }

  @Post(':id/process')
  @ApiOperation({ summary: 'Parse requirements and run ambiguity detection' })
  process(@Param('id') id: string) {
    return this.workflow.process(id);
  }

  @Post(':id/answer')
  @ApiOperation({ summary: 'Submit an answer to a clarifying question' })
  submitAnswer(@Param('id') id: string, @Body() body: SubmitAnswerDto) {
    return this.workflow.submitAnswer(id, body.questionId, body.answer);
  }

  @Post(':id/answers')
  @ApiOperation({
    summary:
      'Submit all answers for the current question round (single refine + ambiguity pass)',
  })
  submitAnswersBatch(@Param('id') id: string, @Body() body: SubmitAnswersDto) {
    return this.workflow.submitAnswersBatch(id, body.answers);
  }

  @Get(':id/final')
  @ApiOperation({ summary: 'Generate Jira-style breakdown when ready' })
  getFinal(@Param('id') id: string) {
    return this.workflow.getFinal(id);
  }

  @Get(':id/export-pdf')
  @ApiOperation({ summary: 'Download PDF (after final Jira is generated)' })
  async exportPdf(@Param('id') id: string) {
    const { buffer, filename } = await this.workflow.exportPdf(id);
    return new StreamableFile(buffer, {
      type: 'application/pdf',
      disposition: `attachment; filename="${filename}"`,
    });
  }

  @Get(':id/export-docx')
  @ApiOperation({ summary: 'Download DOCX (after final Jira is generated)' })
  async exportDocx(@Param('id') id: string) {
    const { buffer, filename } = await this.workflow.exportDocx(id);
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      disposition: `attachment; filename="${filename}"`,
    });
  }
}
