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
import { OrdersController } from '../../src/modules/orders/orders.controller';
import { OrdersService } from '../../src/modules/orders/orders.service';

const userId = '550e8400-e29b-41d4-a716-446655440101';
const courseId = '550e8400-e29b-41d4-a716-446655440001';
const quoteId = '550e8400-e29b-41d4-a716-446655440002';
type IdempotentWork = () => Promise<unknown>;

describe('orders API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const orders = {
    quote: jest.fn(),
    create: jest.fn(),
    simulatePayment: jest.fn(),
    listMine: jest.fn(),
  };
  const idempotency = {
    execute: jest.fn(
      (_scope: string, _user: string, _key: string, _hash: string, work: IdempotentWork) => work(),
    ),
  };
  const rateLimits = { consume: jest.fn().mockResolvedValue(true) };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [OrdersController],
      providers: [
        AccessTokenGuard,
        JwtService,
        IdempotencyInterceptor,
        { provide: OrdersService, useValue: orders },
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
    idempotency.execute.mockImplementation(
      (_scope: string, _user: string, _key: string, _hash: string, work: IdempotentWork) => work(),
    );
  });

  const auth = () => `Bearer ${jwt.signAccessToken({ id: userId, role: 'user' })}`;

  it('rejects client-supplied monetary outcomes', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', auth())
      .send({ courseId, currentPrice: 1 })
      .expect(422);
    expect(orders.quote).not.toHaveBeenCalled();
  });

  it('rejects promotion identifiers that contradict the purchase kind', async () => {
    await request(app.getHttpServer())
      .post('/api/orders/quotes')
      .set('Authorization', auth())
      .send({ courseId, purchaseKind: 'regular', groupId: quoteId })
      .expect(422);
    expect(orders.quote).not.toHaveBeenCalled();
  });

  it('returns a paid zero-yuan order and a pending positive order from the service', async () => {
    orders.create
      .mockResolvedValueOnce({ id: 'free', status: 'paid', payableAmount: 0 })
      .mockResolvedValueOnce({ id: 'positive', status: 'pending_payment', payableAmount: 100 });

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', auth())
      .set('Idempotency-Key', 'free-key')
      .send({ quoteId })
      .expect(201, { id: 'free', status: 'paid', payableAmount: 0 });
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', auth())
      .set('Idempotency-Key', 'paid-key')
      .send({ quoteId })
      .expect(201, { id: 'positive', status: 'pending_payment', payableAmount: 100 });
  });

  it('rate-limits before creating idempotency or order records', async () => {
    rateLimits.consume.mockResolvedValueOnce(false);

    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', auth())
      .set('Idempotency-Key', 'blocked')
      .send({ quoteId })
      .expect(429);
    expect(idempotency.execute).not.toHaveBeenCalled();
    expect(orders.create).not.toHaveBeenCalled();
  });
});
