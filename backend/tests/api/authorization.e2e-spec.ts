import { Controller, Get, UseGuards } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { configureApplication } from '../../src/main';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { JwtService } from '../../src/core/security/jwt.service';
import { Roles } from '../../src/core/security/roles.decorator';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { ConfigModule } from '../../src/core/config/config.module';

@Controller('/api/admin/test')
@UseGuards(AccessTokenGuard, RolesGuard)
class AdminTestController {
  @Get()
  @Roles('admin')
  getAdminResource() {
    return { ok: true };
  }
}

describe('role authorization', () => {
  let app: NestFastifyApplication;
  let jwt: JwtService;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AdminTestController],
      providers: [
        AccessTokenGuard,
        RolesGuard,
        JwtService,
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
            refreshTokenTtlSeconds: 2_592_000,
            nodeEnvironment: 'test',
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

  it('returns 401 without a valid access token', async () => {
    await request(app.getHttpServer()).get('/api/admin/test').expect(401);
  });

  it('returns 403 when a normal user calls an admin endpoint', async () => {
    const token = jwt.signAccessToken({ id: 'user-1', role: 'user' });
    await request(app.getHttpServer())
      .get('/api/admin/test')
      .set('Authorization', `Bearer ${token}`)
      .expect(403);
  });

  it('allows an admin access token', async () => {
    const token = jwt.signAccessToken({ id: 'admin-1', role: 'admin' });
    await request(app.getHttpServer())
      .get('/api/admin/test')
      .set('Authorization', `Bearer ${token}`)
      .expect(200, { ok: true });
  });
});
