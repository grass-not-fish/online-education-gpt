import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { UsersController } from '../../src/modules/users/users.controller';
import { UsersService } from '../../src/modules/users/users.service';
import { OverviewService } from '../../src/modules/users/overview.service';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { LearningRepository } from '../../src/modules/learning/learning.repository';
import { OrdersRepository } from '../../src/modules/orders/orders.repository';
import { CouponRepository } from '../../src/modules/coupons/coupons.repository';
import { ExamsRepository } from '../../src/modules/exams/exams.repository';

describe('user overview API', () => {
  it('uses bounded, scoped queries for user center lists', async () => {
    const table = () => ({
      findMany: jest.fn<Promise<unknown[]>, [Record<string, unknown>]>().mockResolvedValue([]),
      count: jest.fn<Promise<number>, [Record<string, unknown>]>().mockResolvedValue(0),
    });
    const prisma = {
      learningRecord: table(),
      courseFavorite: table(),
      order: table(),
      userCoupon: table(),
      examAttempt: table(),
    };
    const userId = 'first-user';
    await Promise.all([
      new LearningRepository(prisma as never).listForUser(userId, 2, 5),
      new LearningRepository(prisma as never).listFavorites(userId, 2, 5),
      new OrdersRepository(prisma as never).listUserOrders(userId, 2, 5),
      new CouponRepository(prisma as never).listUserCoupons(userId, 2, 5),
      new ExamsRepository(prisma as never).userAttempts(userId, 2, 5),
    ]);
    for (const model of Object.values(prisma)) {
      expect(model.findMany).toHaveBeenCalledTimes(1);
      expect(model.count).toHaveBeenCalledTimes(1);
      const findCall = model.findMany.mock.calls.at(0);
      const countCall = model.count.mock.calls.at(0);
      expect(findCall).toBeDefined();
      expect(countCall).toBeDefined();
      expect(findCall?.[0]).toMatchObject({
        skip: 5,
        take: 5,
        where: { userId },
      });
      expect(countCall?.[0]).toMatchObject({ where: { userId } });
    }
  });

  it('counts each domain with one current-user query', async () => {
    const count = jest
      .fn<Promise<number>, [{ where: Record<string, unknown> }]>()
      .mockResolvedValue(2);
    const prisma = {
      learningRecord: { count },
      order: { count },
      userCoupon: { count },
      examAttempt: { count },
      post: { count },
    };
    expect(await new OverviewService(prisma as never).get('first-user')).toEqual({
      learning: 2,
      orders: 2,
      coupons: 2,
      exams: 2,
      posts: 2,
    });
    expect(count).toHaveBeenCalledTimes(5);
    for (const [index, call] of count.mock.calls.entries()) {
      const where = call[0].where;
      expect(where).toHaveProperty(index === 4 ? 'authorId' : 'userId', 'first-user');
    }
  });

  it('uses the authenticated identity and rejects guests', async () => {
    const overview = {
      get: jest.fn().mockResolvedValue({ learning: 1, orders: 2, coupons: 3, exams: 4, posts: 5 }),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: {} },
        { provide: OverviewService, useValue: overview },
      ],
    })
      .overrideGuard(AccessTokenGuard)
      .useValue({
        canActivate: (context: {
          switchToHttp: () => {
            getRequest: () => { headers: Record<string, string>; user?: { id: string } };
          };
        }) => {
          const req = context.switchToHttp().getRequest();
          if (req.headers.authorization !== 'Bearer first-user') return false;
          req.user = { id: 'first-user' };
          return true;
        },
      })
      .compile();
    const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    try {
      await request(app.getHttpServer()).get('/api/me/overview').expect(403);
      const response = await request(app.getHttpServer())
        .get('/api/me/overview')
        .set('Authorization', 'Bearer first-user')
        .expect(200);
      expect(response.body).toEqual({ learning: 1, orders: 2, coupons: 3, exams: 4, posts: 5 });
      expect(overview.get).toHaveBeenCalledWith('first-user');
    } finally {
      await app.close();
    }
  });
});
