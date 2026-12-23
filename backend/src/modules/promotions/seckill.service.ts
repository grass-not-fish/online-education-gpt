import { ConflictException, Inject, Injectable } from '@nestjs/common';

import { OrdersService } from '../orders/orders.service';
import { PROMOTION_CLOCK, type PromotionClock } from './promotions.service';
import { PromotionsRepository } from './promotions.repository';

@Injectable()
export class SeckillService {
  constructor(
    private readonly repository: PromotionsRepository,
    private readonly orders: OrdersService,
    @Inject(PROMOTION_CLOCK) private readonly clock: PromotionClock,
  ) {}

  purchase(userId: string, promotionId: string, quoteId: string) {
    return this.repository.transaction(async (transaction) => {
      const promotion = await this.repository.activePromotionForUpdate(
        transaction,
        promotionId,
        this.clock,
      );
      if (!promotion || promotion.type !== 'seckill' || !promotion.seckillRule) {
        throw new ConflictException({ code: 'PROMOTION_NOT_ACTIVE', message: '秒杀活动不可用' });
      }
      if (!(await this.repository.decrementStock(transaction, promotionId))) {
        throw new ConflictException({ code: 'SECKILL_SOLD_OUT', message: '库存已售罄' });
      }
      return this.orders.createPaidPromotionOrder(transaction, {
        quoteId,
        userId,
        purchaseKind: 'seckill',
        promotionId,
      });
    });
  }
}
