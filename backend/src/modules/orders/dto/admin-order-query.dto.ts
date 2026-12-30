import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

const trim = (value: unknown): unknown => (typeof value === 'string' ? value.trim() : value);

export type AdminOrderTimeRange = 'week' | 'fifteen_days' | 'month' | 'older';

export class AdminOrderQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => trim(value))
  @IsString()
  @MaxLength(100)
  courseName?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => trim(value))
  @IsString()
  @MaxLength(100)
  username?: string;

  @IsOptional()
  @IsIn(['pending_payment', 'pending_group', 'paid', 'cancelled', 'refunded'])
  status?: 'pending_payment' | 'pending_group' | 'paid' | 'cancelled' | 'refunded';

  @IsOptional()
  @IsIn(['week', 'fifteen_days', 'month', 'older'])
  timeRange?: AdminOrderTimeRange;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;
}
