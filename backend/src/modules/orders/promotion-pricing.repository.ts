import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';

@Injectable()
export class PromotionPricingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findActive(
    promotionId: string,
    courseId: string,
    kind: 'group_buy' | 'seckill',
    groupId: string | undefined,
    now: Date,
  ) {
    const promotion = await this.prisma.promotion.findFirst({
      where: {
        id: promotionId,
        courseId,
        type: kind,
        state: 'published',
        cancelledAt: null,
        startAt: { lte: now },
        endAt: { gt: now },
        course: { status: 'published' },
      },
      include: { course: true, groupBuyRule: true, seckillRule: true },
    });
    if (!promotion) return null;
    if (kind === 'seckill') {
      return !groupId && (promotion.seckillRule?.remainingStock ?? 0) > 0 ? promotion : null;
    }
    if (!promotion.groupBuyRule) return null;
    if (!groupId) return promotion;
    const group = await this.prisma.promotionGroup.findFirst({
      where: { id: groupId, promotionId, status: 'forming', expiresAt: { gt: now } },
    });
    return group && group.memberCount < promotion.groupBuyRule.targetSize ? promotion : null;
  }
}
