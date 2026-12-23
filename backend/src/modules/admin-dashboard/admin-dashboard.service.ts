import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../core/database/prisma.service';

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async trends(now = new Date()) {
    const dayMs = 24 * 60 * 60 * 1000;
    const shanghaiOffsetMs = 8 * 60 * 60 * 1000;
    const localToday = new Date(now.getTime() + shanghaiOffsetMs);
    const start = Date.UTC(
      localToday.getUTCFullYear(),
      localToday.getUTCMonth(),
      localToday.getUTCDate() - 14,
    ) - shanghaiOffsetMs;
    const end = start + 15 * dayMs;
    const [previousUsers, users, orders] = await Promise.all([
      this.prisma.user.count({ where: { role: 'user', createdAt: { lt: new Date(start) } } }),
      this.prisma.user.findMany({
        where: { role: 'user', createdAt: { gte: new Date(start), lt: new Date(end) } },
        select: { createdAt: true },
      }),
      this.prisma.order.findMany({
        where: {
          status: { in: ['paid', 'pending_group'] },
          paidAt: { gte: new Date(start), lt: new Date(end) },
        },
        select: { paidAt: true, payableAmount: true },
      }),
    ]);
    const days = Array.from({ length: 15 }, (_, index) => ({
      date: new Date(start + index * dayMs + shanghaiOffsetMs).toISOString().slice(0, 10),
      userCount: 0,
      orderCount: 0,
      orderAmountCents: 0,
    }));
    for (const user of users) {
      const index = Math.floor((user.createdAt.getTime() - start) / dayMs);
      const day = days[index];
      if (day) day.userCount += 1;
    }
    for (const order of orders) {
      if (!order.paidAt) continue;
      const index = Math.floor((order.paidAt.getTime() - start) / dayMs);
      const day = days[index];
      if (day) {
        day.orderCount += 1;
        day.orderAmountCents += Number(order.payableAmount);
      }
    }
    let total = previousUsers;
    return days.map((day) => ({ ...day, userCount: (total += day.userCount) }));
  }

  async summary() {
    const [
      users,
      courses,
      publishedCourses,
      groupBuys,
      seckills,
      exams,
      publishedExams,
      coupons,
      enabledCoupons,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'user' } }),
      this.prisma.course.count(),
      this.prisma.course.count({ where: { status: 'published' } }),
      this.prisma.promotion.count({ where: { type: 'group_buy' } }),
      this.prisma.promotion.count({ where: { type: 'seckill' } }),
      this.prisma.exam.count(),
      this.prisma.exam.count({ where: { status: 'published' } }),
      this.prisma.couponTemplate.count(),
      this.prisma.couponTemplate.count({ where: { enabled: true } }),
    ]);
    return {
      users,
      courses,
      publishedCourses,
      groupBuys,
      seckills,
      exams,
      publishedExams,
      coupons,
      enabledCoupons,
    };
  }
}
