import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient } from '../../core/database/transaction.types';

export type EntitlementSourceValue = 'regular_purchase' | 'group_buy' | 'seckill';

export interface GrantEntitlementInput {
  userId: string;
  courseId: string;
  source: EntitlementSourceValue;
  sourceOrderId: string;
}

@Injectable()
export class EntitlementRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActive(userId: string, courseId: string) {
    return this.prisma.courseEntitlement.findFirst({
      where: { userId, courseId, revokedAt: null },
      select: { id: true, source: true, grantedAt: true },
    });
  }

  async hasPendingGroup(userId: string, courseId: string) {
    return Boolean(
      await this.prisma.order.findFirst({
        where: { userId, courseId, status: 'pending_group' },
        select: { id: true },
      }),
    );
  }

  async grant(transaction: TransactionClient, input: GrantEntitlementInput) {
    const existing = await transaction.courseEntitlement.findFirst({
      where: { userId: input.userId, courseId: input.courseId, revokedAt: null },
    });
    return (
      existing ??
      transaction.courseEntitlement.create({
        data: input,
      })
    );
  }
}
