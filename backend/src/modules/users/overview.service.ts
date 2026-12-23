import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';

@Injectable()
export class OverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string) {
    const [learning, orders, coupons, exams, posts] = await Promise.all([
      this.prisma.learningRecord.count({
        where: { userId, course: { entitlements: { some: { userId, revokedAt: null } } } },
      }),
      this.prisma.order.count({ where: { userId } }),
      this.prisma.userCoupon.count({ where: { userId } }),
      this.prisma.examAttempt.count({ where: { userId } }),
      this.prisma.post.count({ where: { authorId: userId } }),
    ]);
    return { learning, orders, coupons, exams, posts };
  }
}
