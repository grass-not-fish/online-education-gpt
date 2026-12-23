import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { IdempotencyInterceptor } from '../../src/core/idempotency/idempotency.interceptor';
import { IdempotencyService } from '../../src/core/idempotency/idempotency.service';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { RateLimitService } from '../../src/core/security/rate-limit.module';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { PromotionsController } from '../../src/modules/promotions/promotions.controller';
import { GroupBuyService } from '../../src/modules/promotions/group-buy.service';
import { PromotionsService } from '../../src/modules/promotions/promotions.service';
import { SeckillService } from '../../src/modules/promotions/seckill.service';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const promotionId = '550e8400-e29b-41d4-a716-446655440201';
const groupId = '550e8400-e29b-41d4-a716-446655440202';
const quoteId = '550e8400-e29b-41d4-a716-446655440203';

describe('promotions API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const promotions = { listPublic: jest.fn(), detail: jest.fn() };
  const groups = { start: jest.fn(), join: jest.fn() };
  const seckill = { purchase: jest.fn() };
  const idempotency = {
    execute: jest.fn(
      (_s: string, _u: string, _k: string, _h: string, work: () => Promise<unknown>) => work(),
    ),
  };
  const rateLimits = { consume: jest.fn().mockResolvedValue(true) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [PromotionsController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        IdempotencyInterceptor,
        { provide: PromotionsService, useValue: promotions },
        { provide: GroupBuyService, useValue: groups },
        { provide: SeckillService, useValue: seckill },
        { provide: IdempotencyService, useValue: idempotency },
        { provide: RateLimitService, useValue: rateLimits },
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
  beforeEach(() => {
    jest.clearAllMocks();
    rateLimits.consume.mockResolvedValue(true);
  });
  const auth = () => `Bearer ${jwt.signAccessToken({ id: userId, role: 'user' })}`;

  it('exposes public group-buy lists with server time', async () => {
    promotions.listPublic.mockResolvedValue({ items: [], serverTime: '2026-11-27T08:00:00.000Z' });
    await request(app.getHttpServer())
      .get('/api/group-buys')
      .expect(200, { items: [], serverTime: '2026-11-27T08:00:00.000Z' });
  });

  it('requires idempotency and keeps the path group matched by the service', async () => {
    await request(app.getHttpServer())
      .post(`/api/groups/${groupId}/join`)
      .set('Authorization', auth())
      .send({ quoteId })
      .expect(422);
    expect(groups.join).not.toHaveBeenCalled();

    groups.join.mockResolvedValue({ id: groupId, status: 'forming' });
    await request(app.getHttpServer())
      .post(`/api/groups/${groupId}/join`)
      .set('Authorization', auth())
      .set('Idempotency-Key', 'join-once')
      .send({ quoteId })
      .expect(201);
    expect(groups.join).toHaveBeenCalledWith(userId, groupId, quoteId);
  });

  it('uses the dedicated seckill purchase endpoint', async () => {
    seckill.purchase.mockResolvedValue({ id: 'order', status: 'paid' });
    await request(app.getHttpServer())
      .post(`/api/seckills/${promotionId}/purchase`)
      .set('Authorization', auth())
      .set('Idempotency-Key', 'buy-once')
      .send({ quoteId })
      .expect(201, { id: 'order', status: 'paid' });
  });

  it('rate-limits before creating an idempotency record or buying stock', async () => {
    rateLimits.consume.mockResolvedValueOnce(false);
    await request(app.getHttpServer())
      .post(`/api/seckills/${promotionId}/purchase`)
      .set('Authorization', auth())
      .set('Idempotency-Key', 'blocked')
      .send({ quoteId })
      .expect(429);
    expect(idempotency.execute).not.toHaveBeenCalled();
    expect(seckill.purchase).not.toHaveBeenCalled();
  });
});
