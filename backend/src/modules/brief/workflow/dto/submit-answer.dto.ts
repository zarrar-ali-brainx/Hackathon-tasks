import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class SubmitAnswerDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  questionId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  answer!: string;
}
