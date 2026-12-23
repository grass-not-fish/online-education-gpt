import type { ConfigService } from '@nestjs/config';
import { randomBytes, randomUUID } from 'node:crypto';

import { PrismaService } from '../../../src/core/database/prisma.service';
import { type NewSession, SessionRepository } from '../../../src/modules/auth/session.repository';
import { UsersRepository } from '../../../src/modules/users/users.repository';

describe('auth repositories with PostgreSQL', () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const config = { getOrThrow: <T>() => databaseUrl as T } as unknown as ConfigService;
  const prisma = new PrismaService(config);
  const sessions = new SessionRepository(prisma);
  const users = new UsersRepository(prisma);

  beforeAll(async () => prisma.$connect());
  afterAll(async () => prisma.$disconnect());

  async function createUser() {
    return users.create({
      email: `${randomUUID()}@example.com`,
      passwordHash: 'test-hash',
      nickname: '数据库测试',
      avatarFileId: null,
      gender: 'undisclosed',
      role: 'user',
      status: 'active',
    });
  }

  function session(userId: string, familyId: string, hash: string): NewSession {
    return {
      id: randomUUID(),
      userId,
      familyId,
      refreshTokenHash: hash,
      expiresAt: new Date(Date.now() + 60_000),
      clientSummary: 'integration-test',
    };
  }

  function refreshHash() {
    return randomBytes(32).toString('hex');
  }

  it('enforces unique email storage at the database boundary', async () => {
    const email = `${randomUUID()}@example.com`;
    const input = {
      email,
      passwordHash: 'test-hash',
      nickname: '唯一邮箱',
      avatarFileId: null,
      gender: 'undisclosed' as const,
      role: 'user' as const,
      status: 'active' as const,
    };
    await users.create(input);
    await expect(users.create(input)).rejects.toMatchObject({ status: 409 });
  });

  it('revokes every successor when a rotated refresh token is reused', async () => {
    const user = await createUser();
    const familyId = randomUUID();
    const original = session(user.id, familyId, refreshHash());
    const replacement = session(user.id, familyId, refreshHash());
    await sessions.createSession(original);

    await expect(
      sessions.rotateSession({
        sessionId: original.id,
        presentedHash: original.refreshTokenHash,
        replacement,
      }),
    ).resolves.toMatchObject({ status: 'rotated', userId: user.id });
    await expect(
      sessions.rotateSession({
        sessionId: original.id,
        presentedHash: original.refreshTokenHash,
        replacement: session(user.id, familyId, refreshHash()),
      }),
    ).resolves.toEqual({ status: 'reused' });

    const family = await prisma.authSession.findMany({ where: { familyId } });
    expect(family).toHaveLength(2);
    expect(family.every((entry) => entry.revokedAt !== null)).toBe(true);
  });

  it('revokes the whole family when logout receives an already-rotated token', async () => {
    const user = await createUser();
    const familyId = randomUUID();
    const original = session(user.id, familyId, refreshHash());
    const replacement = session(user.id, familyId, refreshHash());
    await sessions.createSession(original);
    await sessions.rotateSession({
      sessionId: original.id,
      presentedHash: original.refreshTokenHash,
      replacement,
    });

    await sessions.revokeByToken(original.id, original.refreshTokenHash);

    const family = await prisma.authSession.findMany({ where: { familyId } });
    expect(family).toHaveLength(2);
    expect(family.every((entry) => entry.revokedAt !== null)).toBe(true);
  });
});
