import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient, TransactionWork } from '../../core/database/transaction.types';
import type { Prisma } from '../../generated/prisma/client';
import type { OrderStatus, PurchaseKind } from '../../generated/prisma/enums';
import type { AdminOrderTimeRange } from './dto/admin-order-query.dto';

const adminOrderRelations = {
  course: { select: { id: true, title: true } },
  user: { select: { id: true, nickname: true, email: true } },
  promotion: { select: { id: true, title: true } },
  coupon: { select: { id: true, template: { select: { name: true } } } },
} as const;

export interface AdminOrderFilters {
  courseName?: string;
  username?: string;
  status?: OrderStatus;
  timeRange?: AdminOrderTimeRange;
  page: number;
  pageSize: number;
}

export function adminOrderWhere(filters: AdminOrderFilters, now: Date): Prisma.OrderWhereInput {
  const courseName = filters.courseName?.trim();
  const username = filters.username?.trim();
  const days = filters.timeRange === 'week' ? 7 : filters.timeRange === 'fifteen_days' ? 15 : 30;
  const cutoff = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  return {
    ...(courseName
      ? { course: { is: { title: { contains: courseName, mode: 'insensitive' } } } }
      : {}),
    ...(username
      ? {
          user: {
            is: {
              OR: [
                { nickname: { contains: username, mode: 'insensitive' } },
                { email: { contains: username, mode: 'insensitive' } },
              ],
            },
          },
        }
      : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.timeRange
      ? { createdAt: filters.timeRange === 'older' ? { lt: cutoff } : { gte: cutoff, lte: now } }
      : {}),
  };
}

export interface CreateStoredOrder {
  id: string;
  orderNo: string;
  quoteId: string;
  userId: string;
  courseId: string;
  purchaseKind: PurchaseKind;
  promotionId: string | null;
  groupId: string | null;
  couponId: string | null;
  originalPrice: bigint;
  currentPrice: bigint;
  discountAmount: bigint;
  payableAmount: bigint;
  status: OrderStatus;
  expiresAt: Date | null;
  paidAt: Date | null;
}

@Injectable()
export class OrdersRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: TransactionWork<T>) {
    return this.prisma.runInTransaction(work);
  }

  findPublishedCourse(courseId: string) {
    return this.prisma.course.findFirst({ where: { id: courseId, status: 'published' } });
  }

  findPublishedCourseInTransaction(transaction: TransactionClient, courseId: string) {
    return transaction.course.findFirst({
      where: { id: courseId, status: 'published' },
      select: { id: true },
    });
  }

  createQuote(
    data: Parameters<PrismaService['orderQuote']['create']>[0]['data'],
    client: TransactionClient = this.prisma,
  ) {
    return client.orderQuote.create({ data });
  }

  async lockQuote(transaction: TransactionClient, quoteId: string) {
    await transaction.$queryRaw`SELECT id FROM order_quotes WHERE id = ${quoteId}::uuid FOR UPDATE`;
    return transaction.orderQuote.findUnique({ where: { id: quoteId } });
  }

  findOrderByQuote(transaction: TransactionClient, quoteId: string) {
    return transaction.order.findUnique({ where: { quoteId } });
  }

  hasEntitlement(transaction: TransactionClient, userId: string, courseId: string) {
    return transaction.courseEntitlement.findFirst({
      where: { userId, courseId, revokedAt: null },
      select: { id: true },
    });
  }

  createOrder(transaction: TransactionClient, data: CreateStoredOrder) {
    return transaction.order.create({ data });
  }

  consumeQuote(transaction: TransactionClient, id: string, consumedAt: Date) {
    return transaction.orderQuote.update({ where: { id }, data: { consumedAt } });
  }

  event(
    transaction: TransactionClient,
    data: {
      orderId: string;
      fromStatus: OrderStatus | null;
      toStatus: OrderStatus;
      reason: string;
      operatorId?: string;
    },
  ) {
    return transaction.orderEvent.create({ data });
  }

  async lockOrder(transaction: TransactionClient, id: string, userId?: string) {
    await transaction.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
    return transaction.order.findFirst({ where: { id, ...(userId ? { userId } : {}) } });
  }

  updateOrder(
    transaction: TransactionClient,
    id: string,
    data: { status: OrderStatus; paidAt?: Date; refundedAt?: Date },
  ) {
    return transaction.order.update({ where: { id }, data });
  }

  async listUserOrders(userId: string, page = 1, pageSize = 20) {
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { course: { select: { title: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total };
  }

  async listAdminOrders(filters: AdminOrderFilters, now: Date) {
    const where = adminOrderWhere(filters, now);
    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
        include: adminOrderRelations,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.order.count({ where }),
    ]);
    return { items, total };
  }

  adminOrderDetail(id: string) {
    return this.prisma.order.findUnique({
      where: { id },
      include: {
        ...adminOrderRelations,
        events: {
          select: { id: true, fromStatus: true, toStatus: true, reason: true, createdAt: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
  }

  findOrder(transaction: TransactionClient, id: string) {
    return transaction.order.findUnique({ where: { id } });
  }

  async expiredPendingIds(
    transaction: TransactionClient,
    now: Date,
    batchSize: number,
    cursor?: string,
  ) {
    return transaction.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM orders
      WHERE status = 'pending_payment' AND expires_at <= ${now}
        AND (${cursor ?? null}::uuid IS NULL OR id > ${cursor ?? null}::uuid)
      ORDER BY id
      LIMIT ${batchSize}
      FOR UPDATE SKIP LOCKED
    `;
  }
}
