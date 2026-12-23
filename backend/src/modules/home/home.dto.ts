import { ApiProperty } from '@nestjs/swagger';

export class FeaturedCourseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ enum: ['video', 'audio', 'article'] }) type!: string;
  @ApiProperty({ type: 'integer', description: 'Amount in integer cents' }) originalPrice!: number;
  @ApiProperty({ type: 'integer', description: 'Amount in integer cents' }) salePrice!: number;
  @ApiProperty({ type: String, format: 'date-time', description: 'UTC timestamp' })
  createdAt!: string;
}

export class HomePromotionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: ['group-buy', 'seckill'] }) type!: string;
  @ApiProperty({ enum: ['active'] }) lifecycle!: string;
  @ApiProperty({ type: 'integer', description: 'Amount in integer cents' }) price!: number;
  @ApiProperty({ type: String, format: 'date-time', description: 'UTC timestamp' })
  startAt!: string;
  @ApiProperty({ type: String, format: 'date-time', description: 'UTC timestamp' }) endAt!: string;
}

export class HomePromotionsDto {
  @ApiProperty({ type: [HomePromotionDto] }) items!: HomePromotionDto[];
  @ApiProperty({ type: String, format: 'date-time', description: 'UTC timestamp' })
  serverTime!: string;
}
