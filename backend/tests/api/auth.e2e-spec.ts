import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import request from 'supertest';

import { AuthController } from '../../src/modules/auth/auth.controller';
import { AuthService } from '../../src/modules/auth/auth.service';
import {
  type NewSession,
  SessionRepository,
  type SessionRotation,
} from '../../src/modules/auth/session.repository';
import { UsersController } from '../../src/modules/users/users.controller';
import { UsersRepository, type StoredUser } from '../../src/modules/users/users.repository';
import { UsersService } from '../../src/modules/users/users.service';
import { OverviewService } from '../../src/modules/users/overview.service';
import { configureApplication } from '../../src/main';
import { JwtService } from '../../src/core/security/jwt.service';
import { PasswordService } from '../../src/core/security/password.service';
import { AccessTokenGuard } from '../../src/core/security/access-token.guard';
import { RolesGuard } from '../../src/core/security/roles.guard';
import { OriginGuard } from '../../src/core/security/origin.guard';
import { RateLimitService } from '../../src/core/security/rate-limit.module';
import { LoggingModule } from '../../src/core/logging/logging.module';
import { ConfigModule } from '../../src/core/config/config.module';
import { PrismaService } from '../../src/core/database/prisma.service';

class MemoryUsersRepository {
  readonly users = new Map<string, StoredUser>();

  create(input: Omit<StoredUser, 'id' | 'createdAt' | 'updatedAt'>) {
    if ([...this.users.values()].some((user) => user.email === input.email)) {
      throw new ConflictException({ code: 'EMAIL_IN_USE', message: '邮箱已被注册' });
    }
    const now = new Date();
    const user = { ...input, id: `user-${this.users.size + 1}`, createdAt: now, updatedAt: now };
    this.users.set(user.id, user);
    return Promise.resolve(user);
  }

  findByEmail(email: string) {
    return Promise.resolve([...this.users.values()].find((user) => user.email === email) ?? null);
  }

  findById(id: string) {
    return Promise.resolve(this.users.get(id) ?? null);
  }

  updateProfile(
    id: string,
    profile: Partial<Pick<StoredUser, 'nickname' | 'avatarFileId' | 'gender'>>,
  ) {
    const user = this.users.get(id);
    if (!user) return Promise.resolve(null);
    Object.assign(user, profile, { updatedAt: new Date() });
    return Promise.resolve(user);
  }

  updatePassword(id: string, passwordHash: string) {
    const user = this.users.get(id);
    if (!user) return Promise.resolve(null);
    user.passwordHash = passwordHash;
    user.updatedAt = new Date();
    return Promise.resolve(user);
  }
}

interface MemorySession extends NewSession {
  revokedAt: Date | null;
  rotatedAt: Date | null;
}

class MemorySessionRepository {
  readonly sessions = new Map<string, MemorySession>();
  readonly revokedUsers: string[] = [];

  createSession(session: NewSession) {
    this.sessions.set(session.id, { ...session, revokedAt: null, rotatedAt: null });
    return Promise.resolve();
  }

  rotateSession(input: {
    sessionId: string;
    presentedHash: string;
    replacement: Omit<NewSession, 'userId'>;
  }): Promise<SessionRotation> {
    const current = this.sessions.get(input.sessionId);
    if (!current || current.refreshTokenHash !== input.presentedHash || current.revokedAt) {
      return Promise.resolve({ status: 'invalid' } as const);
    }
    if (current.rotatedAt) {
      this.revokeFamily(current.familyId);
      return Promise.resolve({ status: 'reused' } as const);
    }
    current.rotatedAt = new Date();
    this.sessions.set(input.replacement.id, {
      ...input.replacement,
      userId: current.userId,
      revokedAt: null,
      rotatedAt: null,
    });
    return Promise.resolve({ status: 'rotated', userId: current.userId } as const);
  }

  revokeByToken(sessionId: string, presentedHash: string) {
    const session = this.sessions.get(sessionId);
    if (session?.refreshTokenHash === presentedHash) {
      for (const candidate of this.sessions.values()) {
        if (candidate.familyId === session.familyId) candidate.revokedAt = new Date();
      }
    }
    return Promise.resolve();
  }

  revokeAllForUser(userId: string) {
    this.revokedUsers.push(userId);
    for (const session of this.sessions.values()) {
      if (session.userId === userId) session.revokedAt = new Date();
    }
    return Promise.resolve();
  }

  private revokeFamily(familyId: string) {
    for (const session of this.sessions.values()) {
      if (session.familyId === familyId) session.revokedAt = new Date();
    }
  }
}

class MemoryRateLimitService {
  limit = Number.POSITIVE_INFINITY;
  readonly counts = new Map<string, number>();

  consume(_policy: string, subject: string) {
    const count = (this.counts.get(subject) ?? 0) + 1;
    this.counts.set(subject, count);
    return Promise.resolve(count <= this.limit);
  }
}

function refreshCookie(response: request.Response) {
  const header = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = header?.find((value) => value.startsWith('refreshToken='));
  if (!cookie) throw new Error('refresh cookie missing');
  return cookie.split(';')[0] as string;
}

describe('authentication API', () => {
  let app: NestFastifyApplication;
  let users: MemoryUsersRepository;
  let sessions: MemorySessionRepository;
  let rateLimit: MemoryRateLimitService;

  beforeAll(async () => {
    users = new MemoryUsersRepository();
    sessions = new MemorySessionRepository();
    rateLimit = new MemoryRateLimitService();
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule, LoggingModule],
      controllers: [AuthController, UsersController],
      providers: [
        AuthService,
        UsersService,
        { provide: OverviewService, useValue: { get: jest.fn() } },
        JwtService,
        PasswordService,
        AccessTokenGuard,
        RolesGuard,
        OriginGuard,
        { provide: UsersRepository, useValue: users },
        { provide: SessionRepository, useValue: sessions },
        {
          provide: PrismaService,
          useValue: {
            runInTransaction: (work: (transaction: object) => Promise<unknown>) => work({}),
          },
        },
        { provide: RateLimitService, useValue: rateLimit },
        {
          provide: 'AUTH_OPTIONS',
          useValue: {
            jwtSecret: 'test-secret-with-at-least-32-characters',
            accessTokenTtlSeconds: 900,
            refreshTokenTtlSeconds: 2_592_000,
            nodeEnvironment: 'test',
            corsOrigin: 'http://localhost:5173',
          },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    configureApplication(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => app.close());

  it('registers a user without creating a login session or exposing passwordHash', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'user@example.com',
        password: 'abc12345',
        nickname: '普通用户',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      email: 'user@example.com',
      nickname: '普通用户',
      role: 'user',
    });
    expect(response.body).not.toHaveProperty('accessToken');
    expect(response.body).not.toHaveProperty('passwordHash');
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('uses the same login error for an unknown email and a wrong password', async () => {
    const unknown = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'missing@example.com',
        password: 'abc12345',
      })
      .expect(401);
    const wrong = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'user@example.com',
        password: 'wrong123',
      })
      .expect(401);

    const unknownBody = unknown.body as { message: string };
    const wrongBody = wrong.body as { message: string };
    expect(unknownBody.message).toBe('邮箱或密码错误');
    expect(wrongBody.message).toBe(unknownBody.message);
  });

  it('accepts the local loopback alias for refresh while rejecting other origins', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://127.0.0.1:5173')
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://untrusted.example:5173')
      .expect(403);
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'user@example.com',
        password: 'abc12345',
      })
      .expect(200);
    const firstCookie = refreshCookie(login);
    const refreshed = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', firstCookie)
      .expect(200);
    const secondCookie = refreshCookie(refreshed);
    expect(secondCookie).not.toBe(firstCookie);

    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', firstCookie)
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', secondCookie)
      .expect(401);
  });

  it('revokes the refresh family when logout receives a token that was already rotated', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/register')
      .send({
        email: 'logout-race@example.com',
        password: 'abc12345',
        nickname: '退出测试',
      })
      .expect(201);
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'logout-race@example.com',
        password: 'abc12345',
      })
      .expect(200);
    const firstCookie = refreshCookie(login);
    const refreshed = await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', firstCookie)
      .expect(200);
    const replacementCookie = refreshCookie(refreshed);

    await request(app.getHttpServer())
      .post('/api/auth/logout')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', firstCookie)
      .expect(204);
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', replacementCookie)
      .expect(401);
  });

  it('revokes all sessions after a password change', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'user@example.com',
        password: 'abc12345',
      })
      .expect(200);
    const loginBody = login.body as { accessToken: string };
    await request(app.getHttpServer())
      .post('/api/me/password')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .send({ currentPassword: 'abc12345', newPassword: 'new12345' })
      .expect(204);

    expect(sessions.revokedUsers).toContain('user-1');
    await request(app.getHttpServer())
      .post('/api/auth/refresh')
      .set('Origin', 'http://localhost:5173')
      .set('Cookie', refreshCookie(login))
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'abc12345' })
      .expect(401);
    const freshLogin = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'user@example.com', password: 'new12345' })
      .expect(200);
    expect((freshLogin.body as { accessToken: string }).accessToken).toBeTruthy();
  });

  it('returns 429 at the login threshold without changing the generic error body', async () => {
    rateLimit.limit = 2;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'rate-limited@example.com', password: 'abc12345' })
        .expect(401);
    }
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({
        email: 'rate-limited@example.com',
        password: 'abc12345',
      })
      .expect(429);
    rateLimit.limit = Number.POSITIVE_INFINITY;

    const responseBody = response.body as { message: string };
    expect(responseBody.message).toBe('请求过于频繁');
    expect(JSON.stringify(response.body)).not.toContain('rate-limited@example.com');
  });
});
