import type { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../../src/core/database/prisma.service';
import { PasswordService } from '../../../src/core/security/password.service';
import type { SessionRepository } from '../../../src/modules/auth/session.repository';
import { UsersRepository } from '../../../src/modules/users/users.repository';
import { UsersService } from '../../../src/modules/users/users.service';

describe('password change transaction', () => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  const config = {
    getOrThrow: <T>() => databaseUrl as T,
  } as unknown as ConfigService;
  const prisma = new PrismaService(config);
  const passwords = new PasswordService();

  beforeAll(async () => prisma.$connect());
  afterAll(async () => prisma.$disconnect());

  it('rolls back the password update when session revocation fails', async () => {
    const originalHash = await passwords.hash('abc12345');
    const user = await prisma.user.create({
      data: {
        email: `rollback-${Date.now()}@example.com`,
        passwordHash: originalHash,
        nickname: '事务测试',
      },
    });
    const sessions = {
      revokeAllForUser: () => Promise.reject(new Error('injected revocation failure')),
    } as unknown as SessionRepository;
    const service = new UsersService(new UsersRepository(prisma), passwords, sessions, prisma);

    await expect(
      service.changePassword(user.id, {
        currentPassword: 'abc12345',
        newPassword: 'new12345',
      }),
    ).rejects.toThrow('injected revocation failure');

    const reloaded = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(reloaded.passwordHash).toBe(originalHash);
  });
});
