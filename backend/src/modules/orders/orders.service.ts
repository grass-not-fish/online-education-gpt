import { randomUUID } from 'node:crypto';

import { ConflictException, Inject, Injectable, NotFoundException, Optional } from '@nestjs/common';

import type { TransactionClient } from '../../core/database/transaction.types';
import { CouponService } from '../coupons/coupons.service';
import { EntitlementService } from '../learning/entitlement.service';
import type { QuoteDto } from './dto/quote.dto';
import type { AdminOrderQueryDto } from './dto/admin-order-query.dto';
import { monetaryResponse } from './dto/order-response.dto';
import { assertPayable } from './order-state';
import { OrdersRepository } from './orders.repository';
import { PricingService } from './pricing.service';
import { PromotionPricingRepository } from './promotion-pricing.repository';

export const ORDER_CLOCK = Symbol('ORDER_CLOCK');
export type OrderClock = () => Date;

const isUniqueViolation = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

@Injectable()
export class OrdersService {
  constructor(
    private readonly repository: OrdersRepository,
    private readonly pricing: PricingService,
    private readonly coupons: CouponService,
    private readonly entitlements: EntitlementService,
    @Inject(ORDER_CLOCK) private readonly clock: OrderClock,
    @Optional() private readonly promotionPricing?: PromotionPricingRepository,
  ) {}

  async quote(userId: string, input: QuoteDto) {
    const course = await this.repository.findPublishedCourse(input.courseId);
    if (!course) {
      throw new NotFoundException({ code: 'COURSE_NOT_FOUND', message: '课程不存在' });
    }
    if ((await this.entitlements.canLearn(userId, course.id)).purchased) {
      throw new ConflictException({ code: 'COURSE_ALREADY_OWNED', message: '已拥有该课程' });
    }
    const now = this.clock();
    const purchaseKind = input.purchaseKind === 'group-buy' ? 'group_buy' : input.purchaseKind;
    const promotion =
      purchaseKind === 'regular'
        ? null
        : await this.promotionPricing?.findActive(
            input.promotionId!,
            course.id,
            purchaseKind,
            input.groupId,
            now,
          );
    if (purchaseKind !== 'regular' && !promotion) {
      throw new ConflictException({ code: 'PROMOTION_NOT_ACTIVE', message: '活动不可用' });
    }
    return this.repository.transaction(async (transaction) => {
      const coupon = input.couponId
        ? await this.coupons.reserve(transaction, userId, input.couponId, course.id, now)
        : null;
      if (input.couponId && !coupon) {
        throw new ConflictException({ code: 'COUPON_NOT_USABLE', message: '优惠券不可用' });
      }
      const snapshot = this.pricing.calculate(
        Number(course.originalPrice),
        promotion ? Number(promotion.price) : Number(course.salePrice),
        coupon?.template.amount ?? 0,
      );
      return monetaryResponse(
        await this.repository.createQuote(
          {
            userId,
            courseId: course.id,
            purchaseKind,
            promotionId: promotion?.id ?? null,
            groupId: purchaseKind === 'group_buy' ? (input.groupId ?? null) : null,
            couponId: input.couponId ?? null,
            originalPrice: BigInt(snapshot.originalPrice),
            currentPrice: BigInt(snapshot.currentPrice),
            discountAmount: BigInt(snapshot.discountAmount),
            payableAmount: BigInt(snapshot.payableAmount),
            expiresAt: this.pricing.expiresAt(now),
          },
          transaction,
        ),
      );
    });
  }

  async create(userId: string, quoteId: string) {
    const now = this.clock();
    try {
      return await this.repository.transaction(async (transaction) => {
        const quote = await this.repository.lockQuote(transaction, quoteId);
        if (!quote || quote.userId !== userId) this.quoteNotFound();
        const existing = await this.repository.findOrderByQuote(transaction, quoteId);
        if (existing) return monetaryResponse(existing);
        if (quote.purchaseKind !== 'regular' || quote.consumedAt || quote.expiresAt <= now) {
          throw new ConflictException({ code: 'QUOTE_NOT_USABLE', message: '报价已失效' });
        }
        if (
          !(await this.repository.findPublishedCourseInTransaction(transaction, quote.courseId))
        ) {
          throw new ConflictException({
            code: 'COURSE_NOT_PURCHASABLE',
            message: '课程当前不可购买',
          });
        }
        if (await this.repository.hasEntitlement(transaction, userId, quote.courseId)) {
          throw new ConflictException({ code: 'COURSE_ALREADY_OWNED', message: '已拥有该课程' });
        }
        if (
          quote.couponId &&
          !(await this.coupons.reserve(transaction, userId, quote.couponId, quote.courseId, now))
        ) {
          throw new ConflictException({ code: 'COUPON_NOT_USABLE', message: '优惠券不可用' });
        }

        const id = randomUUID();
        const paid = quote.payableAmount === 0n;
        const status = paid ? 'paid' : 'pending_payment';
        const order = await this.repository.createOrder(transaction, {
          id,
          orderNo: this.orderNo(now, id),
          quoteId: quote.id,
          userId,
          courseId: quote.courseId,
          purchaseKind: quote.purchaseKind,
          promotionId: quote.promotionId,
          groupId: quote.groupId,
          couponId: quote.couponId,
          originalPrice: quote.originalPrice,
          currentPrice: quote.currentPrice,
          discountAmount: quote.discountAmount,
          payableAmount: quote.payableAmount,
          status,
          expiresAt: paid ? null : new Date(now.getTime() + 15 * 60_000),
          paidAt: paid ? now : null,
        });
        if (quote.couponId) {
          await this.coupons.use(transaction, userId, quote.couponId, order.id, now);
        }
        await this.repository.consumeQuote(transaction, quote.id, now);
        await this.repository.event(transaction, {
          orderId: order.id,
          fromStatus: null,
          toStatus: status,
          reason: paid ? 'zero_amount_paid' : 'order_created',
          operatorId: userId,
        });
        if (paid) {
          await this.entitlements.grant(transaction, {
            userId,
            courseId: quote.courseId,
            source: 'regular_purchase',
            sourceOrderId: order.id,
          });
        }
        return monetaryResponse(order);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'COURSE_PURCHASE_CONFLICT',
          message: '该课程已有进行中或已完成订单',
        });
      }
      throw error;
    }
  }

  simulatePayment(userId: string, orderId: string) {
    const now = this.clock();
    return this.repository.transaction(async (transaction) => {
      const current = await this.repository.lockOrder(transaction, orderId, userId);
      if (!current) this.orderNotFound();
      assertPayable(current.status, current.expiresAt, now);
      if (current.status === 'paid') return monetaryResponse(current);
      const order = await this.repository.updateOrder(transaction, current.id, {
        status: 'paid',
        paidAt: now,
      });
      await this.repository.event(transaction, {
        orderId: order.id,
        fromStatus: 'pending_payment',
        toStatus: 'paid',
        reason: 'simulated_payment',
        operatorId: userId,
      });
      await this.entitlements.grant(transaction, {
        userId,
        courseId: order.courseId,
        source: 'regular_purchase',
        sourceOrderId: order.id,
      });
      return monetaryResponse(order);
    });
  }

  async listMine(userId: string, page = 1, pageSize = 20) {
    const result = await this.repository.listUserOrders(userId, page, pageSize);
    return { items: result.items.map(monetaryResponse), page, pageSize, total: result.total };
  }

  async listAdmin(query: AdminOrderQueryDto) {
    const result = await this.repository.listAdminOrders(query, this.clock());
    return {
      items: result.items.map(monetaryResponse),
      page: query.page,
      pageSize: query.pageSize,
      total: result.total,
    };
  }

  async adminDetail(id: string) {
    const order = await this.repository.adminOrderDetail(id);
    if (!order) throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: '订单不存在' });
    return monetaryResponse(order);
  }

  expirePending(batchSize: number, cursor?: string) {
    const now = this.clock();
    return this.repository.transaction(async (transaction) => {
      const rows = await this.repository.expiredPendingIds(transaction, now, batchSize, cursor);
      let processed = 0;
      for (const row of rows) {
        const order = await this.repository.findOrder(transaction, row.id);
        if (
          !order ||
          order.status !== 'pending_payment' ||
          !order.expiresAt ||
          order.expiresAt > now
        ) {
          continue;
        }
        await this.repository.updateOrder(transaction, order.id, { status: 'cancelled' });
        await this.repository.event(transaction, {
          orderId: order.id,
          fromStatus: 'pending_payment',
          toStatus: 'cancelled',
          reason: 'payment_expired',
        });
        if (order.couponId) {
          await this.coupons.restore(transaction, order.userId, order.couponId);
        }
        processed += 1;
      }
      return { processed, cursor: rows.at(-1)?.id ?? cursor ?? null };
    });
  }

  async createPaidPromotionOrder(
    transaction: TransactionClient,
    input: {
      quoteId: string;
      userId: string;
      purchaseKind: 'group_buy' | 'seckill';
      promotionId: string;
      groupId?: string;
      quoteGroupId?: string | null;
      status?: 'paid' | 'pending_group';
    },
  ) {
    const now = this.clock();
    const quote = await this.repository.lockQuote(transaction, input.quoteId);
    if (
      !quote ||
      quote.userId !== input.userId ||
      quote.purchaseKind !== input.purchaseKind ||
      quote.promotionId !== input.promotionId ||
      (input.quoteGroupId !== undefined && quote.groupId !== input.quoteGroupId) ||
      quote.consumedAt ||
      quote.expiresAt <= now
    ) {
      throw new ConflictException({ code: 'QUOTE_NOT_USABLE', message: '报价已失效' });
    }
    if (
      quote.couponId &&
      !(await this.coupons.reserve(transaction, input.userId, quote.couponId, quote.courseId, now))
    ) {
      throw new ConflictException({ code: 'COUPON_NOT_USABLE', message: '优惠券不可用' });
    }
    const id = randomUUID();
    const status = input.status ?? 'paid';
    let order;
    try {
      order = await this.repository.createOrder(transaction, {
        id,
        orderNo: this.orderNo(now, id),
        quoteId: quote.id,
        userId: input.userId,
        courseId: quote.courseId,
        purchaseKind: input.purchaseKind,
        promotionId: quote.promotionId,
        groupId: input.groupId ?? quote.groupId,
        couponId: quote.couponId,
        originalPrice: quote.originalPrice,
        currentPrice: quote.currentPrice,
        discountAmount: quote.discountAmount,
        payableAmount: quote.payableAmount,
        status,
        expiresAt: null,
        paidAt: now,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException({
          code: 'PROMOTION_PARTICIPATION_CONFLICT',
          message: '已参与该活动或已拥有课程',
        });
      }
      throw error;
    }
    if (quote.couponId) await this.coupons.use(transaction, input.userId, quote.couponId, id, now);
    await this.repository.consumeQuote(transaction, quote.id, now);
    await this.repository.event(transaction, {
      orderId: id,
      fromStatus: null,
      toStatus: status,
      reason: 'promotion_payment',
      operatorId: input.userId,
    });
    if (status === 'paid') {
      await this.entitlements.grant(transaction, {
        userId: input.userId,
        courseId: quote.courseId,
        source: input.purchaseKind,
        sourceOrderId: id,
      });
    }
    return monetaryResponse(order);
  }

  private orderNo(now: Date, id: string) {
    return `${now.toISOString().replace(/\D/g, '').slice(0, 14)}${id.replaceAll('-', '').slice(0, 12)}`;
  }

  private quoteNotFound(): never {
    throw new NotFoundException({ code: 'QUOTE_NOT_FOUND', message: '报价不存在' });
  }

  private orderNotFound(): never {
    throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: '订单不存在' });
  }
}
