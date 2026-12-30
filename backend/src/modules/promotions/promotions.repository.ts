import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient, TransactionWork } from '../../core/database/transaction.types';

const details = {
  course: { select: { id: true, title: true, status: true, originalPrice: true } },
  groupBuyRule: true,
  seckillRule: true,
} as const;

@Injectable()
export class PromotionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: TransactionWork<T>) {
    return this.prisma.runInTransaction(work);
  }

  findCourse(id: string, transaction: TransactionClient = this.prisma) {
    return transaction.course.findFirst({
      where: { id, status: 'published' },
      select: { id: true },
    });
  }

  create(
    transaction: TransactionClient,
    input: {
      courseId: string;
      title: string;
      type: 'group_buy' | 'seckill';
      price: bigint;
      startAt: Date;
      endAt: Date;
      targetSize?: number;
      totalStock?: number;
    },
  ) {
    return transaction.promotion.create({
      data: {
        courseId: input.courseId,
        title: input.title,
        type: input.type,
        price: input.price,
        startAt: input.startAt,
        endAt: input.endAt,
        ...(input.type === 'group_buy'
          ? { groupBuyRule: { create: { targetSize: input.targetSize! } } }
          : {
              seckillRule: {
                create: { totalStock: input.totalStock!, remainingStock: input.totalStock! },
              },
            }),
      },
      include: details,
    });
  }

  find(id: string, transaction: TransactionClient = this.prisma) {
    return transaction.promotion.findUnique({ where: { id }, include: details });
  }

  listAdmin() {
    return this.prisma.promotion.findMany({
      include: details,
      orderBy: [{ startAt: 'desc' }, { id: 'asc' }],
    });
  }

  listPublic(type: 'group_buy' | 'seckill', now: Date) {
    return this.prisma.promotion.findMany({
      where: {
        type,
        state: 'published',
        cancelledAt: null,
        endAt: { gt: now },
        course: { status: 'published' },
      },
      include: details,
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
    });
  }

  findPublic(id: string, type: 'group_buy' | 'seckill', now: Date) {
    return this.prisma.promotion.findFirst({
      where: {
        id,
        type,
        state: 'published',
        cancelledAt: null,
        endAt: { gt: now },
        course: { status: 'published' },
      },
      include: {
        ...details,
        groups: {
          where: { status: 'forming', expiresAt: { gt: now } },
          orderBy: { createdAt: 'asc' },
        },
      },
    });
  }

  async updateUpcoming(
    transaction: TransactionClient,
    id: string,
    version: number,
    input: {
      title: string;
      price: bigint;
      startAt: Date;
      endAt: Date;
      targetSize?: number;
      totalStock?: number;
    },
  ) {
    const result = await transaction.promotion.updateMany({
      where: { id, version },
      data: {
        title: input.title,
        price: input.price,
        startAt: input.startAt,
        endAt: input.endAt,
        version: { increment: 1 },
      },
    });
    if (result.count !== 1) return null;
    const promotion = await transaction.promotion.findUnique({ where: { id } });
    if (!promotion) return null;
    if (promotion.type === 'group_buy' && input.targetSize !== undefined) {
      await transaction.groupBuyRule.update({
        where: { promotionId: id },
        data: { targetSize: input.targetSize },
      });
    }
    if (promotion.type === 'seckill' && input.totalStock !== undefined) {
      await transaction.seckillRule.update({
        where: { promotionId: id },
        data: { totalStock: input.totalStock, remainingStock: input.totalStock },
      });
    }
    return this.find(id, transaction);
  }

  async setState(
    id: string,
    version: number,
    state: 'published' | 'downlisted' | 'cancelled',
    now: Date,
    cancelledAt?: Date,
  ) {
    const result = await this.prisma.promotion.updateMany({
      where: {
        id,
        version,
        cancelledAt: null,
        endAt: { gt: now },
        state: { in: ['published', 'downlisted'] },
      },
      data: {
        state,
        cancelledAt: state === 'cancelled' ? (cancelledAt ?? new Date()) : null,
        version: { increment: 1 },
      },
    });
    return result.count === 1 ? this.find(id) : null;
  }

  async activePromotionForUpdate(transaction: TransactionClient, id: string, clock: () => Date) {
    await transaction.$queryRaw`SELECT id FROM promotions WHERE id = ${id}::uuid FOR UPDATE`;
    const now = clock();
    return transaction.promotion.findFirst({
      where: {
        id,
        state: 'published',
        cancelledAt: null,
        startAt: { lte: now },
        endAt: { gt: now },
        course: { status: 'published' },
      },
      include: { groupBuyRule: true, seckillRule: true },
    });
  }

  async decrementStock(transaction: TransactionClient, promotionId: string) {
    const result = await transaction.seckillRule.updateMany({
      where: { promotionId, remainingStock: { gt: 0 } },
      data: { remainingStock: { decrement: 1 } },
    });
    return result.count === 1;
  }

  createGroup(
    transaction: TransactionClient,
    data: { id: string; promotionId: string; creatorId: string; expiresAt: Date },
  ) {
    return transaction.promotionGroup.create({ data });
  }

  async lockGroup(transaction: TransactionClient, id: string) {
    await transaction.$queryRaw`SELECT id FROM groups WHERE id = ${id}::uuid FOR UPDATE`;
    const group = await transaction.promotionGroup.findUnique({
      where: { id },
      include: { promotion: { include: { groupBuyRule: true } } },
    });
    return group ? { ...group, targetSize: group.promotion.groupBuyRule?.targetSize ?? 0 } : null;
  }

  async addMember(
    transaction: TransactionClient,
    data: { groupId: string; promotionId: string; userId: string; orderId: string; paidAt: Date },
  ) {
    await transaction.groupMember.create({ data });
    return transaction.promotionGroup.update({
      where: { id: data.groupId },
      data: { memberCount: { increment: 1 } },
    });
  }

  succeedGroup(transaction: TransactionClient, id: string, now: Date) {
    return transaction.promotionGroup.update({
      where: { id },
      data: { status: 'succeeded', succeededAt: now },
    });
  }

  async completeGroupOrders(transaction: TransactionClient, groupId: string) {
    const members = await transaction.groupMember.findMany({
      where: { groupId },
      include: { order: true },
    });
    const completed = [];
    for (const member of members) {
      const order = await transaction.order.update({
        where: { id: member.orderId },
        data: { status: 'paid' },
      });
      await transaction.orderEvent.create({
        data: {
          orderId: order.id,
          fromStatus: 'pending_group',
          toStatus: 'paid',
          reason: 'group_succeeded',
        },
      });
      completed.push(order);
    }
    return completed;
  }

  expiredGroupIds(transaction: TransactionClient, now: Date, batchSize: number, cursor?: string) {
    return transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM groups
      WHERE status = 'forming' AND expires_at <= ${now}
        AND (${cursor ?? null}::uuid IS NULL OR id > ${cursor ?? null}::uuid)
      ORDER BY id LIMIT ${batchSize} FOR UPDATE SKIP LOCKED
    `;
  }

  groupOrders(transaction: TransactionClient, groupId: string) {
    return transaction.order.findMany({ where: { groupId, status: 'pending_group' } });
  }

  failGroup(transaction: TransactionClient, id: string, now: Date) {
    return transaction.promotionGroup.update({
      where: { id },
      data: { status: 'failed', failedAt: now },
    });
  }

  refundOrder(transaction: TransactionClient, id: string, now: Date) {
    return transaction.order.update({
      where: { id },
      data: { status: 'refunded', refundedAt: now },
    });
  }

  settlementEvent(transaction: TransactionClient, orderId: string) {
    return transaction.orderEvent.create({
      data: { orderId, fromStatus: 'pending_group', toStatus: 'refunded', reason: 'group_expired' },
    });
  }
}
