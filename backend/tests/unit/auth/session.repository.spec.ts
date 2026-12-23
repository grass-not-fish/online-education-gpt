import type { PrismaService } from '../../../src/core/database/prisma.service';
import { SessionRepository } from '../../../src/modules/auth/session.repository';

describe('SessionRepository refresh rotation', () => {
  it('keeps the locked session family when the presented token contains another family id', async () => {
    const create = jest.fn<Promise<void>, [unknown]>().mockResolvedValue(undefined);
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          user_id: '11111111-1111-4111-8111-111111111111',
          family_id: '22222222-2222-4222-8222-222222222222',
          refresh_token_hash: 'a'.repeat(64),
          expires_at: new Date(Date.now() + 60_000),
          revoked_at: null,
          rotated_at: null,
        },
      ]),
      authSession: {
        update: jest.fn().mockResolvedValue(undefined),
        updateMany: jest.fn().mockResolvedValue(undefined),
        create,
      },
    };
    const prisma = {
      runInTransaction: (work: (client: typeof transaction) => Promise<unknown>) =>
        work(transaction),
    } as unknown as PrismaService;
    const repository = new SessionRepository(prisma);

    await repository.rotateSession({
      sessionId: '33333333-3333-4333-8333-333333333333',
      presentedHash: 'a'.repeat(64),
      replacement: {
        id: '44444444-4444-4444-8444-444444444444',
        familyId: '99999999-9999-4999-8999-999999999999',
        refreshTokenHash: 'b'.repeat(64),
        expiresAt: new Date(Date.now() + 60_000),
        clientSummary: null,
      },
    });

    const created = create.mock.calls[0]?.[0] as
      { data: { userId: string; familyId: string } } | undefined;
    expect(created?.data).toMatchObject({
      userId: '11111111-1111-4111-8111-111111111111',
      familyId: '22222222-2222-4222-8222-222222222222',
    });
  });
});
