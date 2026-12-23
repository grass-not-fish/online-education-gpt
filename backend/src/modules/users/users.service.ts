import {
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';

import { PasswordService } from '../../core/security/password.service';
import { PrismaService } from '../../core/database/prisma.service';
import { SessionRepository } from '../auth/session.repository';
import type { PasswordDto } from '../auth/dto/password.dto';
import type { ProfileDto } from './dto/profile.dto';
import type { PublicUser } from './domain/user.types';
import { UsersRepository, type StoredUser } from './users.repository';

function toPublicUser(user: StoredUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    avatarFileId: user.avatarFileId,
    gender: user.gender,
    role: user.role,
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionRepository,
    private readonly prisma: PrismaService,
  ) {}

  async getMe(id: string) {
    const user = await this.users.findById(id);
    if (!user || user.status !== 'active') {
      throw new UnauthorizedException({ code: 'UNAUTHORIZED', message: '登录状态无效' });
    }
    return toPublicUser(user);
  }

  async updateProfile(id: string, profile: ProfileDto) {
    if (profile.avatarFileId) {
      const avatar = await this.prisma.uploadFile.findUnique({
        where: { id: profile.avatarFileId },
      });
      if (
        !avatar ||
        avatar.ownerId !== id ||
        avatar.category !== 'image' ||
        avatar.visibility !== 'public' ||
        avatar.status !== 'active'
      ) {
        throw new UnprocessableEntityException({
          code: 'AVATAR_FILE_INVALID',
          message: '头像文件不可用',
        });
      }
    }
    const user = await this.users.updateProfile(id, profile);
    if (!user) throw new NotFoundException({ code: 'USER_NOT_FOUND', message: '用户不存在' });
    return toPublicUser(user);
  }

  async changePassword(id: string, input: PasswordDto) {
    const user = await this.users.findById(id);
    if (!user || !(await this.passwords.verify(user.passwordHash, input.currentPassword))) {
      throw new UnauthorizedException({ code: 'INVALID_PASSWORD', message: '当前密码错误' });
    }
    const passwordHash = await this.passwords.hash(input.newPassword);
    await this.prisma.runInTransaction(async (transaction) => {
      await this.users.updatePassword(id, passwordHash, transaction);
      await this.sessions.revokeAllForUser(id, transaction);
    });
  }
}
