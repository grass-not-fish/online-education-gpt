import { randomUUID } from 'node:crypto';

import { ConflictException, Inject, Injectable } from '@nestjs/common';

import { EntitlementService } from '../learning/entitlement.service';
import { OrdersService } from '../orders/orders.service';
import { PROMOTION_CLOCK, type PromotionClock } from './promotions.service';
import { PromotionsRepository } from './promotions.repository';

@Injectable()
export class GroupBuyService {
  constructor(
    private readonly repository: PromotionsRepository,
    private readonly orders: OrdersService,
    private readonly entitlements: EntitlementService,
    @Inject(PROMOTION_CLOCK) private readonly clock: PromotionClock,
  ) {}

  start(userId: string, promotionId: string, quoteId: string) {
    return this.repository.transaction(async (transaction) => {
      const promotion = await this.repository.activePromotionForUpdate(
        transaction,
        promotionId,
        this.clock,
      );
      if (!promotion || promotion.type !== 'group_buy' || !promotion.groupBuyRule)
        this.notAvailable();
      const now = this.clock();
      const groupId = randomUUID();
      const group = await this.repository.createGroup(transaction, {
        id: groupId,
        promotionId,
        creatorId: userId,
        expiresAt: promotion.endAt,
      });
      const order = await this.orders.createPaidPromotionOrder(transaction, {
        quoteId,
        userId,
        purchaseKind: 'group_buy',
        promotionId,
        groupId,
        quoteGroupId: null,
        status: 'pending_group',
      });
      const updated = await this.repository.addMember(transaction, {
        groupId,
        promotionId,
        userId,
        orderId: order.id,
        paidAt: now,
      });
      if (updated.memberCount >= promotion.groupBuyRule.targetSize) {
        const completed = await this.complete(transaction, groupId, now);
        return {
          ...completed,
          memberCount: updated.memberCount,
          order: { ...order, status: 'paid' },
        };
      }
      return { ...group, memberCount: updated.memberCount, order };
    });
  }

  join(userId: string, groupId: string, quoteId: string) {
    return this.repository.transaction(async (transaction) => {
      const group = await this.repository.lockGroup(transaction, groupId);
      const promotion = group
        ? await this.repository.activePromotionForUpdate(transaction, group.promotionId, this.clock)
        : null;
      const now = this.clock();
      if (
        !group ||
        !promotion ||
        promotion.type !== 'group_buy' ||
        group.status !== 'forming' ||
        (group.expiresAt && group.expiresAt <= now) ||
        group.memberCount >= group.targetSize
      ) {
        this.notJoinable();
      }
      const order = await this.orders.createPaidPromotionOrder(transaction, {
        quoteId,
        userId,
        purchaseKind: 'group_buy',
        promotionId: group.promotionId,
        groupId,
        quoteGroupId: groupId,
        status: 'pending_group',
      });
      const updated = await this.repository.addMember(transaction, {
        groupId,
        promotionId: group.promotionId,
        userId,
        orderId: order.id,
        paidAt: now,
      });
      if (updated.memberCount >= group.targetSize) {
        const completed = await this.complete(transaction, groupId, now);
        return { ...completed, order: { ...order, status: 'paid' } };
      }
      return { ...updated, order };
    });
  }

  private async complete(
    transaction: Parameters<Parameters<PromotionsRepository['transaction']>[0]>[0],
    groupId: string,
    now: Date,
  ) {
    const completedGroup = await this.repository.succeedGroup(transaction, groupId, now);
    const orders = await this.repository.completeGroupOrders(transaction, groupId);
    for (const order of orders) {
      await this.entitlements.grant(transaction, {
        userId: order.userId,
        courseId: order.courseId,
        source: 'group_buy',
        sourceOrderId: order.id,
      });
    }
    return completedGroup;
  }

  private notAvailable(): never {
    throw new ConflictException({ code: 'PROMOTION_NOT_ACTIVE', message: '拼团活动不可用' });
  }

  private notJoinable(): never {
    throw new ConflictException({ code: 'GROUP_NOT_JOINABLE', message: '团组已满或不可加入' });
  }
}
