import request from 'supertest';
import { demoIds } from '../fixtures/ids';
import { createDemoApp, login, realE2e, responseBody, responseId } from './harness';

realE2e('login to learning purchase flow', () => {
  let fixture: Awaited<ReturnType<typeof createDemoApp>>;
  beforeAll(async () => {
    fixture = await createDemoApp();
  });
  afterAll(async () => fixture.app.close());

  it('requires login, claims a coupon, purchases and visits every chapter', async () => {
    await request(fixture.app.getHttpServer()).get('/api/me/orders').expect(401);
    const token = await login(fixture.app);
    const claimed = await request(fixture.app.getHttpServer())
      .post('/api/me/coupons')
      .set('Authorization', token)
      .set('Idempotency-Key', 'journey-coupon')
      .send({ templateId: demoIds.coupon })
      .expect(201);
    const quote = await request(fixture.app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', token)
      .send({ courseId: demoIds.publishedCourse, couponId: responseId(claimed) })
      .expect(201);
    expect(responseBody<{ payableAmount: number }>(quote).payableAmount).toBe(4000);
    const order = await request(fixture.app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', token)
      .set('Idempotency-Key', 'demo-purchase')
      .send({ quoteId: responseId(quote) })
      .expect(201);
    expect(responseBody<{ status: string }>(order).status).toBe('pending_payment');
    await request(fixture.app.getHttpServer())
      .post(`/api/payments/${responseId(order)}/simulate`)
      .set('Authorization', token)
      .set('Idempotency-Key', 'demo-payment')
      .expect(201);
    for (const chapterId of [demoIds.chapterOne, demoIds.chapterTwo]) {
      await request(fixture.app.getHttpServer())
        .get(`/api/courses/${demoIds.publishedCourse}/chapters/${chapterId}`)
        .set('Authorization', token)
        .expect(200);
      await request(fixture.app.getHttpServer())
        .post(`/api/me/learning/${demoIds.publishedCourse}/chapters/${chapterId}/visit`)
        .set('Authorization', token)
        .expect(201);
    }
    const entitlement = await fixture.prisma.courseEntitlement.findFirst({
      where: { userId: demoIds.user, courseId: demoIds.publishedCourse, revokedAt: null },
    });
    expect(entitlement).not.toBeNull();
  });
});
