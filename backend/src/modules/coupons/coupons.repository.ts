import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient, TransactionWork } from '../../core/database/transaction.types';
import type { UserCouponStatus } from '../../generated/prisma/enums';
import type { CouponTemplateResponse } from './dto/coupon-response.dto';

const templateInclude = { courses: { select: { courseId: true } } } as const;

type StoredTemplate = NonNullable<
  Awaited<ReturnType<PrismaService['couponTemplate']['findUnique']>>
> & { courses: Array<{ courseId: string }> };

const mapTemplate = (template: StoredTemplate): CouponTemplateResponse => ({
  ...template,
  amount: Number(template.amount),
  courseIds: template.courses.map(({ courseId }) => courseId),
});

@Injectable()
export class CouponRepository {
  constructor(private readonly prisma: PrismaService) {}

  transaction<T>(work: TransactionWork<T>) {
    return this.prisma.runInTransaction(work);
  }

  async publishedCourseIds(ids: string[]) {
    const courses = await this.prisma.course.findMany({
      where: { id: { in: ids }, status: 'published' },
      select: { id: true },
    });
    return new Set(courses.map(({ id }) => id));
  }

  async createTemplate(input: {
    name: string;
    amount: number;
    startAt: Date;
    endAt: Date;
    courseIds: string[];
    totalQuantity: number;
    enabled: boolean;
  }) {
    const template = await this.prisma.couponTemplate.create({
      data: {
        name: input.name,
        amount: BigInt(input.amount),
        startAt: input.startAt,
        endAt: input.endAt,
        totalQuantity: input.totalQuantity,
        enabled: input.enabled,
        activationVersion: input.enabled ? 1 : 0,
        courses: { create: input.courseIds.map((courseId) => ({ courseId })) },
      },
      include: templateInclude,
    });
    return mapTemplate(template);
  }

  async listTemplates() {
    const templates = await this.prisma.couponTemplate.findMany({
      include: templateInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    });
    return templates.map(mapTemplate);
  }

  async findTemplate(id: string, client: TransactionClient = this.prisma) {
    const template = await client.couponTemplate.findUnique({
      where: { id },
      include: templateInclude,
    });
    return template ? mapTemplate(template) : null;
  }

  async updateTemplate(
    id: string,
    expectedVersion: number,
    input: {
      name: string;
      amount: number;
      startAt: Date;
      endAt: Date;
      courseIds: string[];
      totalQuantity: number;
    },
  ) {
    return this.transaction(async (transaction) => {
      const updated = await transaction.couponTemplate.updateMany({
        where: { id, version: expectedVersion, enabled: false },
        data: {
          name: input.name,
          amount: BigInt(input.amount),
          startAt: input.startAt,
          endAt: input.endAt,
          totalQuantity: input.totalQuantity,
          version: { increment: 1 },
        },
      });
      if (updated.count !== 1) return null;
      await transaction.couponTemplateCourse.deleteMany({ where: { templateId: id } });
      await transaction.couponTemplateCourse.createMany({
        data: input.courseIds.map((courseId) => ({ templateId: id, courseId })),
      });
      return this.findTemplate(id, transaction);
    });
  }

  async setEnabled(id: string, enabled: boolean, expectedVersion: number) {
    return this.transaction(async (transaction) => {
      await this.lockTemplate(transaction, id);
      const current = await this.findTemplate(id, transaction);
      if (!current || current.version !== expectedVersion) return null;
      if (current.enabled === enabled) return current;
      if (!enabled) {
        await transaction.userCoupon.updateMany({
          where: {
            templateId: id,
            activationVersion: current.activationVersion,
            status: { in: ['unused', 'restored'] },
          },
          data: { status: 'invalidated', usedAt: null, orderId: null },
        });
      }
      await transaction.couponTemplate.update({
        where: { id },
        data: {
          enabled,
          ...(enabled ? { activationVersion: { increment: 1 } } : {}),
          version: { increment: 1 },
        },
      });
      return this.findTemplate(id, transaction);
    });
  }

  async claim(userId: string, templateId: string, now: Date) {
    return this.transaction(async (transaction) => {
      await this.lockTemplate(transaction, templateId);
      const template = await transaction.couponTemplate.findUnique({
        where: { id: templateId },
        include: templateInclude,
      });
      const publishedApplicableCourses = template
        ? await transaction.couponTemplateCourse.count({
            where: { templateId, course: { status: 'published' } },
          })
        : 0;
      if (
        !template ||
        !template.enabled ||
        template.activationVersion < 1 ||
        publishedApplicableCourses === 0 ||
        now < template.startAt ||
        now >= template.endAt
      ) {
        return { kind: 'not-claimable' as const };
      }
      const existing = await transaction.userCoupon.findUnique({
        where: {
          templateId_userId_activationVersion: {
            templateId,
            userId,
            activationVersion: template.activationVersion,
          },
        },
      });
      if (existing) return { kind: 'claimed' as const, coupon: existing };
      const claimedCount = await transaction.userCoupon.count({
        where: {
          templateId,
          activationVersion: template.activationVersion,
          status: { not: 'invalidated' },
        },
      });
      if (claimedCount >= template.totalQuantity) return { kind: 'exhausted' as const };
      const coupon = await transaction.userCoupon.create({
        data: { templateId, userId, activationVersion: template.activationVersion },
      });
      return { kind: 'claimed' as const, coupon };
    });
  }

  async listClaimableForCourse(courseId: string, userId: string | null, now: Date) {
    const templates = await this.prisma.couponTemplate.findMany({
      where: {
        enabled: true,
        startAt: { lte: now },
        endAt: { gt: now },
        courses: { some: { courseId, course: { status: 'published' } } },
      },
      include: {
        ...templateInclude,
        userCoupons: userId ? { where: { userId }, select: { activationVersion: true } } : false,
      },
      orderBy: [{ amount: 'desc' }, { id: 'asc' }],
    });
    return templates.map((template) => ({
      template: mapTemplate(template),
      claimed:
        userId !== null &&
        template.userCoupons.some(
          (coupon) => coupon.activationVersion === template.activationVersion,
        ),
    }));
  }

  async listUserCoupons(userId: string, page = 1, pageSize = 20) {
    const where = { userId };
    const [items, total] = await Promise.all([
      this.prisma.userCoupon.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { template: { include: templateInclude } },
        orderBy: [{ claimedAt: 'desc' }, { id: 'asc' }],
      }),
      this.prisma.userCoupon.count({ where }),
    ]);
    return { items, total };
  }

  listUsableForCourse(userId: string, courseId: string, now: Date) {
    return this.prisma.userCoupon.findMany({
      where: {
        userId,
        status: { in: ['unused', 'restored'] },
        template: {
          enabled: true,
          startAt: { lte: now },
          endAt: { gt: now },
          courses: { some: { courseId, course: { status: 'published' } } },
        },
      },
      include: { template: { include: templateInclude } },
      orderBy: [{ template: { amount: 'desc' } }, { claimedAt: 'asc' }],
    });
  }

  async reserve(
    transaction: TransactionClient,
    userId: string,
    couponId: string,
    courseId: string,
    now: Date,
  ) {
    await transaction.$queryRaw`SELECT id FROM user_coupons WHERE id = ${couponId}::uuid FOR UPDATE`;
    const coupon = await transaction.userCoupon.findFirst({
      where: {
        id: couponId,
        userId,
        status: { in: ['unused', 'restored'] },
        template: {
          enabled: true,
          startAt: { lte: now },
          endAt: { gt: now },
          courses: { some: { courseId, course: { status: 'published' } } },
        },
      },
      include: { template: true },
    });
    return coupon && coupon.activationVersion === coupon.template.activationVersion
      ? { ...coupon, template: { ...coupon.template, amount: Number(coupon.template.amount) } }
      : null;
  }

  async use(
    transaction: TransactionClient,
    userId: string,
    couponId: string,
    orderId: string,
    usedAt: Date,
  ) {
    const result = await transaction.userCoupon.updateMany({
      where: { id: couponId, userId, status: { in: ['unused', 'restored'] }, orderId: null },
      data: { status: 'used', orderId, usedAt },
    });
    return result.count === 1;
  }

  async restore(transaction: TransactionClient, userId: string, couponId: string) {
    const identity = await transaction.userCoupon.findFirst({
      where: { id: couponId, userId },
      select: { templateId: true },
    });
    if (!identity) return false;
    await this.lockTemplate(transaction, identity.templateId);
    await transaction.$queryRaw`SELECT id FROM user_coupons WHERE id = ${couponId}::uuid FOR UPDATE`;
    const coupon = await transaction.userCoupon.findFirst({
      where: { id: couponId, userId, status: 'used' },
      include: { template: true },
    });
    if (!coupon) return false;
    const status: UserCouponStatus =
      coupon.template.enabled && coupon.template.activationVersion === coupon.activationVersion
        ? 'restored'
        : 'invalidated';
    await transaction.userCoupon.update({
      where: { id: coupon.id },
      data: { status, orderId: null, usedAt: null },
    });
    return true;
  }

  private async lockTemplate(transaction: TransactionClient, id: string) {
    await transaction.$queryRaw`SELECT id FROM coupon_templates WHERE id = ${id}::uuid FOR UPDATE`;
  }
}
