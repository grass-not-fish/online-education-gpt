import { Transform } from 'class-transformer';
import { IsIn, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';

import type { CourseType } from '../domain/course.types';

export class ChapterCreateDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  title!: string;

  @IsIn(['video', 'audio', 'article'])
  type!: CourseType;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsUUID()
  mediaFileId?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  contentHtml?: string;
}

export class ChapterUpdateDto {
  @ValidateIf((_, value: unknown) => value !== undefined)
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  title?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsUUID()
  mediaFileId?: string;

  @ValidateIf((_, value: unknown) => value !== undefined)
  @IsString()
  @MinLength(1)
  contentHtml?: string;
}

export class ChapterMoveDto {
  @IsIn(['up', 'down'])
  direction!: 'up' | 'down';
}
