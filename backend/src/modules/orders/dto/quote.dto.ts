import {
  IsIn,
  IsOptional,
  IsUUID,
  Validate,
  ValidateIf,
  type ValidationArguments,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

@ValidatorConstraint({ name: 'quotePurchaseShape', async: false })
class QuotePurchaseShapeConstraint implements ValidatorConstraintInterface {
  validate(_courseId: string, arguments_: ValidationArguments) {
    const input = arguments_.object as QuoteDto;
    if (input.purchaseKind === 'regular') return !input.promotionId && !input.groupId;
    if (input.purchaseKind === 'seckill') return Boolean(input.promotionId) && !input.groupId;
    return Boolean(input.promotionId);
  }

  defaultMessage() {
    return 'promotionId/groupId 与 purchaseKind 不匹配';
  }
}

export class QuoteDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  @Validate(QuotePurchaseShapeConstraint)
  courseId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  couponId?: string;

  @ApiPropertyOptional({ enum: ['regular', 'group-buy', 'seckill'], default: 'regular' })
  @IsOptional()
  @IsIn(['regular', 'group-buy', 'seckill'])
  purchaseKind: 'regular' | 'group-buy' | 'seckill' = 'regular';

  @ApiPropertyOptional({ format: 'uuid' })
  @ValidateIf((input: QuoteDto) => input.purchaseKind !== 'regular')
  @IsUUID()
  promotionId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @ValidateIf((input: QuoteDto) => input.purchaseKind === 'group-buy')
  @IsUUID()
  groupId?: string;
}
