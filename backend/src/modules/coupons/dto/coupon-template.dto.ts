import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CouponTemplateInputDto {
  @IsString()
  @MaxLength(40)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  amount!: number;

  @IsDateString({ strict: true })
  startAt!: string;

  @IsDateString({ strict: true })
  endAt!: string;

  @IsArray()
  @ArrayMinSize(1)
  @IsUUID('4', { each: true })
  courseIds!: string[];

  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalQuantity!: number;
}

export class CouponTemplateCreateDto extends CouponTemplateInputDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

export class CouponTemplateUpdateDto extends CouponTemplateInputDto {}

export class ClaimCouponDto {
  @IsUUID()
  templateId!: string;
}

export class CouponCourseQueryDto {
  @IsUUID()
  courseId!: string;
}

export class EmptyCouponQueryDto {}
