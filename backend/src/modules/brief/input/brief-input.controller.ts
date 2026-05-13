import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BriefSessionService } from '../session/brief-session.service';
import { BriefInputService } from './brief-input.service';
import { UploadTextDto } from './dto/upload-text.dto';

@ApiTags('input')
@Controller('input')
export class BriefInputController {
  constructor(
    private readonly input: BriefInputService,
    private readonly sessions: BriefSessionService,
  ) {}

  @Post('upload')
  @ApiOperation({
    summary: 'Create session from text and/or uploaded .txt / .pdf / .docx',
  })
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody({
    description:
      'JSON: { "text": "..." }. Multipart: field `text` (optional) + optional file `file`.',
    type: UploadTextDto,
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 15 * 1024 * 1024 },
    }),
  )
  async upload(
    @Body() body: UploadTextDto,
    @UploadedFile() file?: Express.Multer.File,
  ): Promise<{ sessionId: string; normalizedText: string }> {
    const parts: string[] = [];
    if (body?.text?.trim()) {
      parts.push(body.text.trim());
    }
    if (file?.buffer?.length) {
      parts.push(await this.input.textFromUpload(file));
    }
    if (parts.length === 0) {
      throw new BadRequestException(
        'Provide `text` in the body and/or a `file` (.txt / .pdf / .docx).',
      );
    }
    const normalized = this.input.combineParts(parts);
    const session = this.sessions.createSession(normalized);
    return {
      sessionId: session.id,
      normalizedText: session.rawInput,
    };
  }
}
