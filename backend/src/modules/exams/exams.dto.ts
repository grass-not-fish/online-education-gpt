import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class QuestionOptionDto {
  @IsString() text!: string;
  @IsBoolean() isCorrect!: boolean;
}
export class QuestionCreateDto {
  @IsIn(['single', 'multiple']) type!: 'single' | 'multiple';
  @IsString() stem!: string;
  @IsString() explanation!: string;
  @IsInt() @Min(1) score!: number;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionDto)
  options!: QuestionOptionDto[];
}
export class QuestionUpdateDto {
  @IsOptional() @IsString() stem?: string;
  @IsOptional() @IsString() explanation?: string;
  @IsOptional() @IsBoolean() enabled?: boolean;
  @IsOptional()
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionDto)
  options?: QuestionOptionDto[];
}
export class ExamCreateDto {
  @IsString() @MaxLength(100) title!: string;
  @IsString() description!: string;
  @IsInt() @Min(1) durationMinutes!: number;
  @IsInt() @Min(1) passScore!: number;
  @IsArray() @ArrayMinSize(1) @ArrayUnique() @IsUUID('all', { each: true }) questionIds!: string[];
}
export class SaveAnswerDto {
  @IsArray() @ArrayUnique() @IsUUID('all', { each: true }) selectedOptionIds!: string[];
}
export class FinalAnswerDto extends SaveAnswerDto {
  @IsUUID() questionSnapshotId!: string;
}
export class SubmitDto {
  @ApiPropertyOptional({ type: [FinalAnswerDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FinalAnswerDto)
  answers?: FinalAnswerDto[];
}
