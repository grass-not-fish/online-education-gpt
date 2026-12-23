import { ConflictException, Injectable, RequestTimeoutException } from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';

const isUniqueViolation = (error: unknown) =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';

@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  async execute<T>(
    scope: string,
    userId: string,
    key: string,
    requestHash: string,
    work: () => Promise<T>,
  ): Promise<T> {
    let owner = false;
    try {
      await this.prisma.idempotencyRecord.create({
        data: {
          scope,
          userId,
          key,
          requestHash,
          expiresAt: new Date(Date.now() + 24 * 60 * 60_000),
        },
      });
      owner = true;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }

    if (owner) {
      try {
        const value = await work();
        await this.prisma.idempotencyRecord.update({
          where: { scope_userId_key: { scope, userId, key } },
          data: { statusCode: 201, responseBody: value as object },
        });
        return value;
      } catch (error) {
        await this.prisma.idempotencyRecord.deleteMany({ where: { scope, userId, key } });
        throw error;
      }
    }

    for (let attempt = 0; attempt < 100; attempt += 1) {
      const record = await this.prisma.idempotencyRecord.findUnique({
        where: { scope_userId_key: { scope, userId, key } },
      });
      if (!record) return this.execute(scope, userId, key, requestHash, work);
      if (record.requestHash !== requestHash) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED',
          message: 'Idempotency-Key 已用于不同请求',
        });
      }
      if (record.responseBody !== null) return record.responseBody as T;
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new RequestTimeoutException({
      code: 'IDEMPOTENCY_REQUEST_PENDING',
      message: '相同请求仍在处理中',
    });
  }
}
