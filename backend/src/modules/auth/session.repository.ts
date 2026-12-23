import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../core/database/prisma.service';
import type { TransactionClient } from '../../core/database/transaction.types';

export interface NewSession {
  id: string;
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  expiresAt: Date;
  clientSummary: string | null;
}

export type SessionRotation =
  { status: 'rotated'; userId: string } | { status: 'invalid' } | { status: 'reused' };

@Injectable()
export class SessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createSession(session: NewSession) {
    await this.prisma.authSession.create({ data: session });
  }

  rotateSession(input: {
    sessionId: string;
    presentedHash: string;
    replacement: Omit<NewSession, 'userId'>;
  }): Promise<SessionRotation> {
    return this.prisma.runInTransaction(async (transaction) => {
      const rows = await transaction.$queryRaw<
        Array<{
          user_id: string;
          family_id: string;
          refresh_token_hash: string;
          expires_at: Date;
          revoked_at: Date | null;
          rotated_at: Date | null;
        }>
      >`
        SELECT user_id, family_id, refresh_token_hash, expires_at, revoked_at, rotated_at
        FROM auth_sessions
        WHERE id = ${input.sessionId}::uuid
        FOR UPDATE
      `;
      const current = rows[0];
      if (
        !current ||
        current.refresh_token_hash !== input.presentedHash ||
        current.revoked_at ||
        current.expires_at <= new Date()
      ) {
        return { status: 'invalid' };
      }
      if (current.rotated_at) {
        await transaction.authSession.updateMany({
          where: { familyId: current.family_id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        return { status: 'reused' };
      }
      await transaction.authSession.update({
        where: { id: input.sessionId },
        data: { rotatedAt: new Date(), lastSeenAt: new Date() },
      });
      await transaction.authSession.create({
        data: {
          ...input.replacement,
          userId: current.user_id,
          familyId: current.family_id,
        },
      });
      return { status: 'rotated', userId: current.user_id };
    });
  }

  async revokeByToken(sessionId: string, presentedHash: string) {
    await this.prisma.runInTransaction(async (transaction) => {
      const rows = await transaction.$queryRaw<
        Array<{ family_id: string; refresh_token_hash: string }>
      >`
        SELECT family_id, refresh_token_hash
        FROM auth_sessions
        WHERE id = ${sessionId}::uuid
        FOR UPDATE
      `;
      const current = rows[0];
      if (!current || current.refresh_token_hash !== presentedHash) return;
      await transaction.authSession.updateMany({
        where: { familyId: current.family_id, revokedAt: null },
        data: { revokedAt: new Date(), lastSeenAt: new Date() },
      });
    });
  }

  async revokeAllForUser(userId: string, transaction?: TransactionClient) {
    const client = transaction ?? this.prisma;
    await client.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
