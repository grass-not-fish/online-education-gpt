/* eslint-disable @typescript-eslint/require-await */
import { IdempotencyService } from '../../../src/core/idempotency/idempotency.service';

describe('IdempotencyService', () => {
  const records = new Map<string, { requestHash: string; responseBody: unknown }>();
  const prisma = {
    idempotencyRecord: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: { scope: string; userId: string; key: string; requestHash: string };
        }) => {
          const compound = `${data.scope}:${data.userId}:${data.key}`;
          if (records.has(compound)) throw Object.assign(new Error('duplicate'), { code: 'P2002' });
          records.set(compound, { requestHash: data.requestHash, responseBody: null });
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { scope_userId_key: { scope: string; userId: string; key: string } };
          data: { responseBody: unknown };
        }) => {
          const key = `${where.scope_userId_key.scope}:${where.scope_userId_key.userId}:${where.scope_userId_key.key}`;
          const existing = records.get(key)!;
          records.set(key, { ...existing, responseBody: data.responseBody });
        },
      ),
      findUnique: jest.fn(
        async ({
          where,
        }: {
          where: { scope_userId_key: { scope: string; userId: string; key: string } };
        }) =>
          records.get(
            `${where.scope_userId_key.scope}:${where.scope_userId_key.userId}:${where.scope_userId_key.key}`,
          ) ?? null,
      ),
      deleteMany: jest.fn(),
    },
  };
  const service = new IdempotencyService(prisma as never);

  beforeEach(() => {
    records.clear();
    jest.clearAllMocks();
  });

  it('runs concurrent identical requests once and replays the original response', async () => {
    let calls = 0;
    const work = async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 20));
      return { id: 'order-1' };
    };

    const results = await Promise.all([
      service.execute('orders:create', 'user-1', 'key-1', 'hash-a', work),
      service.execute('orders:create', 'user-1', 'key-1', 'hash-a', work),
    ]);

    expect(calls).toBe(1);
    expect(results).toEqual([{ id: 'order-1' }, { id: 'order-1' }]);
  });

  it('rejects reuse of a key with a different request hash', async () => {
    await service.execute('orders:create', 'user-1', 'key-1', 'hash-a', async () => ({
      id: 'one',
    }));

    await expect(
      service.execute('orders:create', 'user-1', 'key-1', 'hash-b', async () => ({ id: 'two' })),
    ).rejects.toMatchObject({ response: { code: 'IDEMPOTENCY_KEY_REUSED' } });
  });
});
