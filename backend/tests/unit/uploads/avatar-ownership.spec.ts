import { UsersService } from '../../../src/modules/users/users.service';
import type { UsersRepository } from '../../../src/modules/users/users.repository';
import type { PasswordService } from '../../../src/core/security/password.service';
import type { SessionRepository } from '../../../src/modules/auth/session.repository';
import type { PrismaService } from '../../../src/core/database/prisma.service';

describe('profile avatar ownership', () => {
  it.each([
    [
      'another user',
      { ownerId: 'other', category: 'image', visibility: 'public', status: 'active' },
    ],
    [
      'admin media',
      { ownerId: 'user-1', category: 'media', visibility: 'protected', status: 'active' },
    ],
  ])('rejects %s as a profile avatar', async (_label, upload) => {
    const updateProfile = jest.fn();
    const users = { updateProfile } as unknown as UsersRepository;
    const prisma = {
      uploadFile: { findUnique: jest.fn().mockResolvedValue(upload) },
    } as unknown as PrismaService;
    const service = new UsersService(users, {} as PasswordService, {} as SessionRepository, prisma);
    await expect(
      service.updateProfile('user-1', { avatarFileId: '550e8400-e29b-41d4-a716-446655440001' }),
    ).rejects.toBeDefined();
    expect(updateProfile).not.toHaveBeenCalled();
  });
});
