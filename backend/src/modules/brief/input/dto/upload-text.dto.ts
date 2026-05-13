import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UploadTextDto {
  @ApiPropertyOptional({ description: 'Raw client requirements (paste)' })
  @IsOptional()
  @IsString()
  text?: string;
}
