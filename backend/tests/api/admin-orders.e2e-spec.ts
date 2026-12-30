import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { ConfigModule } from '../../src/core/config/config.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { AdminOrdersController } from '../../src/modules/orders/admin-orders.controller';
import { OrdersService } from '../../src/modules/orders/orders.service';

const orderId = '550e8400-e29b-41d4-a716-446655440201';

describe('admin orders API', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;
  const orders = {
    listAdmin: jest.fn().mockResolvedValue({ items: [], page: 1, pageSize: 20, total: 0 }),
    adminDetail: jest.fn().mockResolvedValue({ id: orderId, orderNo: 'ZX123' }),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AdminOrdersController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        { provide: OrdersService, useValue: orders },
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
  const token = (role: 'admin' | 'user') =>
    `Bearer ${jwt.signAccessToken({ id: '550e8400-e29b-41d4-a716-446655440101', role })}`;

  it('restricts the order list and detail to administrators', async () => {
    await request(app.getHttpServer()).get('/api/admin/orders').expect(401);
    await request(app.getHttpServer())
      .get('/api/admin/orders')
      .set('Authorization', token('user'))
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/admin/orders/${orderId}`)
      .set('Authorization', token('user'))
      .expect(403);
    expect(orders.listAdmin).not.toHaveBeenCalled();
    expect(orders.adminDetail).not.toHaveBeenCalled();
  });

  it('validates filters and passes a combined query to the service', async () => {
    await request(app.getHttpServer())
      .get('/api/admin/orders?timeRange=invalid')
      .set('Authorization', token('admin'))
      .expect(422);
    const result = await request(app.getHttpServer())
      .get(
        '/api/admin/orders?courseName=%20Vue%20&username=%20Lin%20&status=paid&timeRange=fifteen_days&page=2',
      )
      .set('Authorization', token('admin'))
      .expect(200);
    expect(result.body).toMatchObject({ total: 0 });
    expect(orders.listAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        courseName: 'Vue',
        username: 'Lin',
        status: 'paid',
        timeRange: 'fifteen_days',
        page: 2,
      }),
    );
    await request(app.getHttpServer())
      .get(`/api/admin/orders/${orderId}`)
      .set('Authorization', token('admin'))
      .expect(200, { id: orderId, orderNo: 'ZX123' });
  });
});
