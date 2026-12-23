import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../../src/core/database/prisma.service';
import { CouponRepository } from '../../../src/modules/coupons/coupons.repository';
import { CouponService } from '../../../src/modules/coupons/coupons.service';

describe('coupon claim and activation transactions', () => {
  const prisma = new PrismaService(new ConfigService(process.env));
  const repository = new CouponRepository(prisma);
  const now = new Date('2026-11-27T08:00:00.000Z');
  const service = new CouponService(repository, () => now);
  let userId: string;
  let courseId: string;

  beforeAll(async () => prisma.$connect());

  beforeEach(async () => {
    const user = await prisma.user.create({
      data: {
        email: `coupon-${crypto.randomUUID()}@example.com`,
        passwordHash: 'hash',
        nickname: '领券用户',
      },
    });
    const course = await prisma.course.create({
      data: {
        title: '优惠券课程',
        type: 'article',
        summary: 'summary',
        descriptionHtml: '<p>description</p>',
        instructor: 'teacher',
        originalPrice: 5_000n,
        salePrice: 3_000n,
        status: 'published',
      },
    });
    userId = user.id;
    courseId = course.id;
  });

  afterEach(async () => {
    await prisma.userCoupon.deleteMany({ where: { userId } });
    await prisma.couponTemplateCourse.deleteMany({ where: { courseId } });
    await prisma.couponTemplate.deleteMany({});
    await prisma.course.delete({ where: { id: courseId } });
    await prisma.user.delete({ where: { id: userId } });
  });

  afterAll(async () => prisma.$disconnect());

  const createEnabledTemplate = () =>
    service.createTemplate({
      name: '并发券',
      amount: 1_000,
      startAt: '2026-11-27T00:00:00.000Z',
      endAt: '2026-11-28T00:00:00.000Z',
      courseIds: [courseId],
      totalQuantity: 1,
      enabled: true,
    });

  it('creates one record for two simultaneous claims', async () => {
    const template = await createEnabledTemplate();

    const claimed = await Promise.all([
      service.claim(userId, template.id),
      service.claim(userId, template.id),
    ]);

    expect(claimed[0].id).toBe(claimed[1].id);
    await expect(
      prisma.userCoupon.count({ where: { templateId: template.id, userId } }),
    ).resolves.toBe(1);
  });

  it('invalidates unused/restored coupons on disable and permits a new claim after re-enable', async () => {
    const template = await createEnabledTemplate();
    const first = await service.claim(userId, template.id);
    await prisma.userCoupon.update({ where: { id: first.id }, data: { status: 'restored' } });

    const disabled = await service.setEnabled(template.id, false, template.version);
    await expect(prisma.userCoupon.findUnique({ where: { id: first.id } })).resolves.toMatchObject({
      status: 'invalidated',
    });

    const enabled = await service.setEnabled(disabled.id, true, disabled.version);
    const second = await service.claim(userId, enabled.id);

    expect(enabled.activationVersion).toBe(template.activationVersion + 1);
    expect(second.id).not.toBe(first.id);
    expect(second.activationVersion).toBe(enabled.activationVersion);
  });

  it('rejects claims using disabled templates at the fixed server time', async () => {
    const template = await createEnabledTemplate();
    const disabled = await service.setEnabled(template.id, false, template.version);

    await expect(service.claim(userId, disabled.id)).rejects.toMatchObject({
      response: { code: 'COUPON_NOT_CLAIMABLE' },
    });
  });

  it('rejects a direct claim after every applicable course is downlisted', async () => {
    const template = await createEnabledTemplate();
    await prisma.course.update({ where: { id: courseId }, data: { status: 'downlisted' } });

    await expect(service.claim(userId, template.id)).rejects.toMatchObject({
      response: { code: 'COUPON_NOT_CLAIMABLE' },
    });
    await expect(prisma.userCoupon.count({ where: { templateId: template.id } })).resolves.toBe(0);
  });

  it('enforces one coupon per order at the database boundary', async () => {
    const firstTemplate = await createEnabledTemplate();
    const secondTemplate = await service.createTemplate({
      name: '第二张券',
      amount: 500,
      startAt: '2026-11-27T00:00:00.000Z',
      endAt: '2026-11-28T00:00:00.000Z',
      courseIds: [courseId],
      totalQuantity: 1,
      enabled: true,
    });
    const orderId = crypto.randomUUID();
    await prisma.userCoupon.create({
      data: {
        templateId: firstTemplate.id,
        userId,
        activationVersion: firstTemplate.activationVersion,
        status: 'used',
        usedAt: now,
        orderId,
      },
    });

    await expect(
      prisma.userCoupon.create({
        data: {
          templateId: secondTemplate.id,
          userId,
          activationVersion: secondTemplate.activationVersion,
          status: 'used',
          usedAt: now,
          orderId,
        },
      }),
    ).rejects.toThrow();
  });

  it('reserves, uses and restores through the supplied transaction client', async () => {
    const template = await createEnabledTemplate();
    const claimed = await service.claim(userId, template.id);
    const orderId = crypto.randomUUID();

    await prisma.$transaction(async (transaction) => {
      await expect(
        service.reserve(transaction, userId, claimed.id, courseId, now),
      ).resolves.toMatchObject({ id: claimed.id, status: 'unused' });
      await service.use(transaction, userId, claimed.id, orderId, now);
    });
    await expect(
      prisma.userCoupon.findUnique({ where: { id: claimed.id } }),
    ).resolves.toMatchObject({ status: 'used', orderId });

    await prisma.$transaction((transaction) => service.restore(transaction, userId, claimed.id));
    await expect(
      prisma.userCoupon.findUnique({ where: { id: claimed.id } }),
    ).resolves.toMatchObject({ status: 'restored', orderId: null, usedAt: null });
  });
});
