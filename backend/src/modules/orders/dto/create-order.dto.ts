import { IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOrderDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  quoteId!: string;
}
