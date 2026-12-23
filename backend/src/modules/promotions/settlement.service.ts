import { Inject, Injectable } from '@nestjs/common';

import { CouponService } from '../coupons/coupons.service';
import { PROMOTION_CLOCK, type PromotionClock } from './promotions.service';
import { PromotionsRepository } from './promotions.repository';

export interface SettlementResult {
  processed: number;
  refundedOrders: number;
  cursor: string | null;
}

@Injectable()
export class SettlementService {
  constructor(
    private readonly repository: PromotionsRepository,
    private readonly coupons: CouponService,
    @Inject(PROMOTION_CLOCK) private readonly clock: PromotionClock,
  ) {}

  async settleExpiredGroups(batchSize: number, cursor?: string): Promise<SettlementResult> {
    const now = this.clock();
    const rows = await this.repository.transaction((transaction) =>
      this.repository.expiredGroupIds(transaction, now, batchSize, cursor),
    );
    let processed = 0;
    let refundedOrders = 0;
    for (const row of rows) {
      const result = await this.repository.transaction(async (transaction) => {
        const group = await this.repository.lockGroup(transaction, row.id);
        const checkedAt = this.clock();
        if (!group || group.status !== 'forming' || group.expiresAt > checkedAt) {
          return { processed: 0, refundedOrders: 0 };
        }
        const orders = await this.repository.groupOrders(transaction, group.id);
        for (const order of orders) {
          await this.repository.refundOrder(transaction, order.id, checkedAt);
          await this.repository.settlementEvent(transaction, order.id);
          if (order.couponId) await this.coupons.restore(transaction, order.userId, order.couponId);
        }
        await this.repository.failGroup(transaction, group.id, checkedAt);
        return { processed: 1, refundedOrders: orders.length };
      });
      processed += result.processed;
      refundedOrders += result.refundedOrders;
    }
    return { processed, refundedOrders, cursor: rows.at(-1)?.id ?? cursor ?? null };
  }
}
