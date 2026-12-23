import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { AdminCouponsController } from '../../src/modules/coupons/admin-coupons.controller';
import { CouponsController } from '../../src/modules/coupons/coupons.controller';
import { CouponService } from '../../src/modules/coupons/coupons.service';
import { IdempotencyService } from '../../src/core/idempotency/idempotency.service';
import { IdempotencyInterceptor } from '../../src/core/idempotency/idempotency.interceptor';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const courseId = '550e8400-e29b-41d4-a716-446655440001';
const templateId = '550e8400-e29b-41d4-a716-446655440201';

describe('coupons API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const coupons = {
    listTemplates: jest.fn(),
    getTemplate: jest.fn(),
    createTemplate: jest.fn(),
    updateTemplate: jest.fn(),
    setEnabled: jest.fn(),
    listClaimableForCourse: jest.fn(),
    claim: jest.fn(),
    listUserCoupons: jest.fn(),
    listUsableForCourse: jest.fn(),
  };
  const idempotency = {
    execute: jest.fn((_scope, _userId, _key, _hash, work: () => unknown) => work()),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [CouponsController, AdminCouponsController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        { provide: CouponService, useValue: coupons },
        { provide: IdempotencyService, useValue: idempotency },
        IdempotencyInterceptor,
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
  beforeEach(() => jest.clearAllMocks());

  const token = (role: 'user' | 'admin', id = userId) =>
    `Bearer ${jwt.signAccessToken({ id, role })}`;

  it('lists course claimable coupons for guests without trusting a client clock', async () => {
    coupons.listClaimableForCourse.mockResolvedValue({
      items: [{ template: { id: templateId, amount: 1_000 }, claimed: false }],
      serverTime: '2026-11-27T08:00:00.000Z',
    });

    await request(app.getHttpServer())
      .get(`/api/courses/${courseId}/claimable-coupons`)
      .expect(200)
      .expect(({ body }) => expect(body).toMatchObject({ serverTime: '2026-11-27T08:00:00.000Z' }));
    await request(app.getHttpServer())
      .get(`/api/courses/${courseId}/claimable-coupons?now=1999-01-01T00:00:00.000Z`)
      .expect(422);
  });

  it('claims for the authenticated user and requires authentication for user coupon lists', async () => {
    coupons.claim.mockResolvedValue({ id: '550e8400-e29b-41d4-a716-446655440301', templateId });

    await request(app.getHttpServer())
      .post('/api/me/coupons')
      .set('Authorization', token('user'))
      .set('Idempotency-Key', 'claim-test')
      .send({ templateId })
      .expect(201);
    expect(coupons.claim).toHaveBeenCalledWith(userId, templateId);
    expect(idempotency.execute).toHaveBeenCalledWith(
      'coupons:claim',
      userId,
      'claim-test',
      expect.any(String),
      expect.any(Function),
    );
    await request(app.getHttpServer()).get('/api/me/coupons').expect(401);
  });

  it('uses the documented usable-coupon route and protects admin template writes by role', async () => {
    coupons.listUsableForCourse.mockResolvedValue({
      items: [],
      serverTime: '2026-11-27T08:00:00.000Z',
    });
    await request(app.getHttpServer())
      .get(`/api/orders/usable-coupons?courseId=${courseId}`)
      .set('Authorization', token('user'))
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/admin/coupon-templates')
      .set('Authorization', token('user'))
      .send({})
      .expect(403);
  });
});
