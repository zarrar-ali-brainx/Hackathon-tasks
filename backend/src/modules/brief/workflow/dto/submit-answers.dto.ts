import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AnswerEntryDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  questionId!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  answer!: string;
}

export class SubmitAnswersDto {
  @ApiProperty({ type: [AnswerEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AnswerEntryDto)
  answers!: AnswerEntryDto[];
}
