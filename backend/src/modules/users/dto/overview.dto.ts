import { ApiProperty } from '@nestjs/swagger';

export class OverviewDto {
  @ApiProperty({ type: Number, minimum: 0 }) learning!: number;
  @ApiProperty({ type: Number, minimum: 0 }) orders!: number;
  @ApiProperty({ type: Number, minimum: 0 }) coupons!: number;
  @ApiProperty({ type: Number, minimum: 0 }) exams!: number;
  @ApiProperty({ type: Number, minimum: 0 }) posts!: number;
}
