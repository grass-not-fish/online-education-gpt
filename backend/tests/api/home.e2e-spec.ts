import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';
import { HomeController } from '../../src/modules/home/home.controller';
import { HomeService } from '../../src/modules/home/home.service';
import { ServerTimeInterceptor } from '../../src/common/interceptors/server-time.interceptor';

describe('home API', () => {
  it('filters expired and upcoming activities from cached candidates', async () => {
    const now = Date.now();
    const active = {
      id: 'active',
      lifecycle: 'active',
      startAt: new Date(now - 1000),
      endAt: new Date(now + 60_000),
    };
    const upcoming = {
      id: 'upcoming',
      lifecycle: 'upcoming',
      startAt: new Date(now + 60_000),
      endAt: new Date(now + 120_000),
    };
    const service = new HomeService(
      { featured: jest.fn() } as never,
      {
        listPublic: jest
          .fn()
          .mockResolvedValueOnce({ items: [active, upcoming] })
          .mockResolvedValueOnce({ items: [] }),
      } as never,
      {
        getOrLoad: (_key: string, _tag: string, _ttl: number, load: () => Promise<unknown>) =>
          load(),
      } as never,
    );
    const response = await service.promotions();
    expect(response.items).toEqual([active]);
    expect(new Date(response.serverTime).toISOString()).toBe(response.serverTime);
  });

  it('serves public featured courses and active promotions with server time', async () => {
    const home = {
      featured: jest.fn().mockResolvedValue([{ id: 'course-1' }]),
      promotions: jest.fn().mockResolvedValue({
        items: [{ id: 'promotion-1' }],
        serverTime: '2026-12-01T00:00:00.000Z',
      }),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [HomeController],
      providers: [{ provide: HomeService, useValue: home }],
    }).compile();
    const app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.useGlobalInterceptors(new ServerTimeInterceptor());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    try {
      const featured = await request(app.getHttpServer()).get('/api/home/featured').expect(200);
      expect(featured.body).toEqual([{ id: 'course-1' }]);
      expect(new Date(String(featured.headers['x-server-time'])).toISOString()).toBe(
        featured.headers['x-server-time'],
      );
      const promotions = await request(app.getHttpServer()).get('/api/home/promotions').expect(200);
      expect(promotions.body).toEqual({
        items: [{ id: 'promotion-1' }],
        serverTime: '2026-12-01T00:00:00.000Z',
      });
    } finally {
      await app.close();
    }
  });
});
