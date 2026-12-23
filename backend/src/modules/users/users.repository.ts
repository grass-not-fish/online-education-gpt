import { ConflictException, Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient } from '../../core/database/transaction.types';
import type { UserGender, UserRole, UserStatus } from './domain/user.types';

export interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
  nickname: string;
  avatarFileId: string | null;
  gender: UserGender;
  role: UserRole;
  status: UserStatus;
  createdAt: Date;
  updatedAt: Date;
}

type CreateUser = Omit<StoredUser, 'id' | 'createdAt' | 'updatedAt'>;
type ProfileChanges = Partial<Pick<StoredUser, 'nickname' | 'avatarFileId' | 'gender'>>;

@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateUser): Promise<StoredUser> {
    try {
      return await this.prisma.user.create({ data: input });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') {
        throw new ConflictException({ code: 'EMAIL_IN_USE', message: '邮箱已被注册' });
      }
      throw error;
    }
  }

  findByEmail(email: string): Promise<StoredUser | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findById(id: string): Promise<StoredUser | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }

  updateProfile(id: string, data: ProfileChanges): Promise<StoredUser> {
    return this.prisma.user.update({ where: { id }, data });
  }

  updatePassword(
    id: string,
    passwordHash: string,
    transaction?: TransactionClient,
  ): Promise<StoredUser> {
    const client = transaction ?? this.prisma;
    return client.user.update({ where: { id }, data: { passwordHash } });
  }
}
