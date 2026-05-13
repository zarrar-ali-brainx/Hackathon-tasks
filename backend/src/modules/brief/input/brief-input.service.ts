import { BadRequestException, Injectable } from '@nestjs/common';
import * as mammoth from 'mammoth';

// pdf-parse is CommonJS; keep require for reliable runtime in Nest builds.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (data: Buffer) => Promise<{ text: string }>;

@Injectable()
export class BriefInputService {
  normalizeRequirementText(input: string): string {
    const trimmed = input.trim().replace(/\r\n/g, '\n');
    const collapsed = trimmed.replace(/\n{3,}/g, '\n\n');
    return collapsed.trim();
  }

  async textFromUpload(file: Express.Multer.File): Promise<string> {
    const name = file.originalname?.toLowerCase() ?? '';
    const mime = file.mimetype ?? '';

    if (name.endsWith('.pdf') || mime === 'application/pdf') {
      const result = await pdfParse(file.buffer);
      const text = (result.text ?? '').trim();
      if (!text) {
        throw new BadRequestException(
          'Could not extract text from this PDF (empty or image-only).',
        );
      }
      return text;
    }

    if (name.endsWith('.docx') || mime.includes('wordprocessingml')) {
      const result = await mammoth.extractRawText({ buffer: file.buffer });
      return result.value ?? '';
    }

    if (name.endsWith('.txt') || mime.startsWith('text/')) {
      return file.buffer.toString('utf8');
    }

    throw new BadRequestException(
      'Unsupported file type. Use .txt, .pdf, or .docx only.',
    );
  }

  combineParts(parts: string[]): string {
    const nonEmpty = parts.map((p) => p.trim()).filter(Boolean);
    if (nonEmpty.length === 0) {
      throw new BadRequestException(
        'Provide non-empty text and/or a .txt / .pdf / .docx file.',
      );
    }
    return this.normalizeRequirementText(nonEmpty.join('\n\n'));
  }
}
