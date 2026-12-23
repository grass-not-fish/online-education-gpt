import { Type } from 'class-transformer';
import { IsIn, IsInt, IsISO8601, IsOptional, IsPositive, IsUUID, Min } from 'class-validator';

export class PromotionInputDto {
  @IsUUID()
  courseId!: string;

  @IsIn(['group-buy', 'seckill'])
  type!: 'group-buy' | 'seckill';

  @Type(() => Number)
  @IsInt()
  @IsPositive()
  price!: number;

  @IsISO8601()
  startAt!: string;

  @IsISO8601()
  endAt!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  targetSize?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  totalStock?: number;
}

export class PromotionUpdateDto extends PromotionInputDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}

export class PromotionVersionDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}

export class PromotionPurchaseDto {
  @IsUUID()
  quoteId!: string;
}
