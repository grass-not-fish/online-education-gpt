import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { AdminDashboardController } from '../../src/modules/admin-dashboard/admin-dashboard.controller';
import { AdminDashboardService } from '../../src/modules/admin-dashboard/admin-dashboard.service';

describe('admin dashboard API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const summary = {
    todayOrderCount: 2,
    todayOrderAmountCents: 1500,
    todayRefundedOrderCount: 3,
    users: 2,
    publishedCourses: 1,
    activeGroupBuys: 4,
    activeSeckills: 5,
    enabledCoupons: 3,
  };
  const trends = [{ date: '2026-12-21', userCount: 2, orderCount: 1, orderAmountCents: 500 }];
  const service = { summary: jest.fn().mockResolvedValue(summary), trends: jest.fn().mockResolvedValue(trends) };
  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AdminDashboardController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        { provide: AdminDashboardService, useValue: service },
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
          },
        },
      ],
    }).compile();
    jwt = moduleRef.get(JwtService);
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterAll(async () => app.close());
  const token = (role: 'admin' | 'user') =>
    `Bearer ${jwt.signAccessToken({ id: '550e8400-e29b-41d4-a716-446655440101', role })}`;
  it('returns counts only to an administrator', async () => {
    await request(app.getHttpServer()).get('/api/admin/dashboard/summary').expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/dashboard/summary')
      .set('Authorization', token('user'))
      .expect(403);
    const result = await request(app.getHttpServer())
      .get('/api/admin/dashboard/summary')
      .set('Authorization', token('admin'))
      .expect(200);
    expect(result.body).toEqual(summary);
    expect(service.summary).toHaveBeenCalledTimes(1);
  });
  it('returns trends only to an administrator', async () => {
    await request(app.getHttpServer()).get('/api/admin/dashboard/trends').expect(401);
    await request(app.getHttpServer()).get('/api/admin/dashboard/trends')
      .set('Authorization', token('user')).expect(403);
    const result = await request(app.getHttpServer()).get('/api/admin/dashboard/trends')
      .set('Authorization', token('admin')).expect(200);
    expect(result.body).toEqual(trends);
  });
});

it('fills 15 Shanghai days with daily new users and paid orders', async () => {
  const user = {
    findMany: jest.fn().mockResolvedValue([
      { createdAt: new Date('2026-12-05T16:00:00.000Z') },
      { createdAt: new Date('2026-12-20T15:59:59.000Z') },
    ]),
  };
  const order = { findMany: jest.fn().mockResolvedValue([
    { paidAt: new Date('2026-12-05T16:00:00.000Z'), payableAmount: 1250n },
    { paidAt: new Date('2026-12-05T17:00:00.000Z'), payableAmount: 250n },
  ]) };
  const dashboard = new AdminDashboardService({ user, order } as never);
  const days = await dashboard.trends(new Date('2026-12-21T08:00:00.000Z'));
  expect(days).toHaveLength(15);
  expect(days[0]).toEqual({ date: '2026-12-06', userCount: 1, orderCount: 2, orderAmountCents: 1500 });
  expect(days[1]).toEqual({ date: '2026-12-07', userCount: 0, orderCount: 0, orderAmountCents: 0 });
  expect(days[14]).toEqual({ date: '2026-12-20', userCount: 1, orderCount: 0, orderAmountCents: 0 });
  expect(order.findMany).toHaveBeenCalledWith({
    where: { paidAt: {
      gte: new Date('2026-12-05T16:00:00.000Z'), lt: new Date('2026-12-20T16:00:00.000Z'),
    } },
    select: { paidAt: true, payableAmount: true },
  });
});

it('counts each database domain and published subset without reading rows', async () => {
  const user = { count: jest.fn().mockResolvedValue(2) };
  const order = {
    aggregate: jest.fn().mockResolvedValue({ _count: { _all: 2 }, _sum: { payableAmount: 1500n } }),
    count: jest.fn().mockResolvedValue(3),
  };
  const course = { count: jest.fn().mockResolvedValue(1) };
  const promotion = { count: jest.fn().mockResolvedValueOnce(4).mockResolvedValueOnce(5) };
  const couponTemplate = { count: jest.fn().mockResolvedValue(3) };
  const dashboard = new AdminDashboardService({
    user,
    order,
    course,
    promotion,
    couponTemplate,
  } as never);
  const now = new Date('2026-12-21T08:00:00.000Z');
  await expect(dashboard.summary(now)).resolves.toEqual({
    todayOrderCount: 2,
    todayOrderAmountCents: 1500,
    todayRefundedOrderCount: 3,
    users: 2,
    publishedCourses: 1,
    activeGroupBuys: 4,
    activeSeckills: 5,
    enabledCoupons: 3,
  });
  expect(order.aggregate).toHaveBeenCalledWith({ where: { status: { in: ['paid', 'pending_group'] }, paidAt: {
    gte: new Date('2026-12-20T16:00:00.000Z'), lt: new Date('2026-12-21T16:00:00.000Z'),
  } }, _count: { _all: true }, _sum: { payableAmount: true } });
  expect(order.count).toHaveBeenCalledWith({ where: { status: 'refunded', refundedAt: {
    gte: new Date('2026-12-20T16:00:00.000Z'), lt: new Date('2026-12-21T16:00:00.000Z'),
  } } });
  expect(user.count).toHaveBeenCalledWith({ where: { role: 'user' } });
  expect(course.count).toHaveBeenCalledWith({ where: { status: 'published' } });
  expect(promotion.count).toHaveBeenCalledWith({ where: { type: 'group_buy', state: 'published', startAt: { lte: now }, endAt: { gt: now }, course: { status: 'published' } } });
  expect(promotion.count).toHaveBeenCalledWith({ where: { type: 'seckill', state: 'published', startAt: { lte: now }, endAt: { gt: now }, course: { status: 'published' } } });
  expect(couponTemplate.count).toHaveBeenCalledWith({ where: { enabled: true } });
});
