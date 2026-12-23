import request from 'supertest';
import { demoIds } from '../fixtures/ids';
import { createDemoApp, login, realE2e, responseId } from './harness';
import { SettlementService } from '../../src/modules/promotions/settlement.service';
import { demoSeed } from '../../src/seed/demo-seed';

realE2e('promotion purchase flow', () => {
  let fixture: Awaited<ReturnType<typeof createDemoApp>>;
  beforeAll(async () => {
    fixture = await createDemoApp();
  });
  afterAll(async () => fixture.app.close());

  it('completes a group with two paid members', async () => {
    const first = await login(fixture.app);
    const second = await login(fixture.app, 'student2@demo.example');
    const startQuote = await request(fixture.app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', first)
      .send({
        courseId: demoIds.groupCourse,
        purchaseKind: 'group-buy',
        promotionId: demoIds.groupPromotion,
      })
      .expect(201);
    const started = await request(fixture.app.getHttpServer())
      .post(`/api/group-buys/${demoIds.groupPromotion}/groups`)
      .set('Authorization', first)
      .set('Idempotency-Key', 'group-start')
      .send({ quoteId: responseId(startQuote) })
      .expect(201);
    const groupId = responseId(started);
    const joinQuote = await request(fixture.app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', second)
      .send({
        courseId: demoIds.groupCourse,
        purchaseKind: 'group-buy',
        promotionId: demoIds.groupPromotion,
        groupId,
      })
      .expect(201);
    await request(fixture.app.getHttpServer())
      .post(`/api/groups/${groupId}/join`)
      .set('Authorization', second)
      .set('Idempotency-Key', 'group-join')
      .send({ quoteId: responseId(joinQuote) })
      .expect(201);
    expect(
      (await fixture.prisma.promotionGroup.findUniqueOrThrow({ where: { id: groupId } })).status,
    ).toBe('succeeded');
    expect(
      await fixture.prisma.courseEntitlement.count({
        where: { courseId: demoIds.groupCourse, revokedAt: null },
      }),
    ).toBe(2);
  });

  it('limits seckill purchases to stock', async () => {
    const first = await login(fixture.app);
    const second = await login(fixture.app, 'student2@demo.example');
    for (const [token, key] of [
      [first, 'seckill-first'],
      [second, 'seckill-second'],
    ] as Array<[string, string]>) {
      const quote = await request(fixture.app.getHttpServer())
        .post('/api/orders/quotes')
        .set('Authorization', token)
        .send({
          courseId: demoIds.seckillCourse,
          purchaseKind: 'seckill',
          promotionId: demoIds.seckillPromotion,
        })
        .expect(201);
      await request(fixture.app.getHttpServer())
        .post(`/api/seckills/${demoIds.seckillPromotion}/purchase`)
        .set('Authorization', token)
        .set('Idempotency-Key', key)
        .send({ quoteId: responseId(quote) })
        .expect(201);
    }
    expect(
      (
        await fixture.prisma.seckillRule.findUniqueOrThrow({
          where: { promotionId: demoIds.seckillPromotion },
        })
      ).remainingStock,
    ).toBe(0);
    expect(
      await fixture.prisma.order.count({
        where: { promotionId: demoIds.seckillPromotion, status: 'paid' },
      }),
    ).toBe(2);
  });

  it('refunds an expired group once', async () => {
    await demoSeed(fixture.prisma, { reset: true, environment: 'test' });
    const token = await login(fixture.app);
    const quote = await request(fixture.app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', token)
      .send({
        courseId: demoIds.groupCourse,
        purchaseKind: 'group-buy',
        promotionId: demoIds.groupPromotion,
      })
      .expect(201);
    const started = await request(fixture.app.getHttpServer())
      .post(`/api/group-buys/${demoIds.groupPromotion}/groups`)
      .set('Authorization', token)
      .set('Idempotency-Key', 'group-refund')
      .send({ quoteId: responseId(quote) })
      .expect(201);
    const groupId = responseId(started);
    await fixture.prisma.promotionGroup.update({
      where: { id: groupId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const settlement = fixture.app.get(SettlementService);
    expect((await settlement.settleExpiredGroups(10)).refundedOrders).toBe(1);
    expect((await settlement.settleExpiredGroups(10)).refundedOrders).toBe(0);
    expect(
      (await fixture.prisma.promotionGroup.findUniqueOrThrow({ where: { id: groupId } })).status,
    ).toBe('failed');
  });
});
