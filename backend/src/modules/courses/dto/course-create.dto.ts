import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';

import type { CourseType } from '../domain/course.types';

const trimInput = (value: unknown): unknown => (typeof value === 'string' ? value.trim() : value);

export class CourseCreateDto {
  @ApiProperty()
  @Transform(({ value }: { value: unknown }) => trimInput(value))
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  title!: string;

  @ApiProperty({ enum: ['video', 'audio', 'article'] })
  @IsIn(['video', 'audio', 'article'])
  type!: CourseType;

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  coverFileId!: string | null;

  @ApiPropertyOptional()
  @Transform(({ value }: { value: unknown }) => trimInput(value))
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(500)
  summary?: string;

  @ApiPropertyOptional()
  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  descriptionHtml?: string;

  @ApiProperty()
  @Transform(({ value }: { value: unknown }) => trimInput(value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  instructor!: string;

  @ApiProperty({ type: 'integer', description: 'Amount in integer cents' })
  @IsInt()
  @Min(0)
  originalPrice!: number;

  @ApiProperty({ type: 'integer', description: 'Amount in integer cents' })
  @IsInt()
  @Min(0)
  salePrice!: number;
}
