/* eslint-disable @typescript-eslint/require-await */
import { PricingService } from '../../../src/modules/orders/pricing.service';
import { OrdersService } from '../../../src/modules/orders/orders.service';

const now = new Date('2026-11-27T08:00:00.000Z');
const userId = '550e8400-e29b-41d4-a716-446655440101';
const courseId = '550e8400-e29b-41d4-a716-446655440001';
const quoteId = '550e8400-e29b-41d4-a716-446655440002';
const couponId = '550e8400-e29b-41d4-a716-446655440003';

describe('order transaction boundary', () => {
  const transaction = { marker: 'transaction-client' };
  let state: { orders: unknown[]; quoteConsumed: boolean; couponUsed: boolean };
  const quote: {
    id: string;
    userId: string;
    courseId: string;
    purchaseKind: 'regular';
    promotionId: null;
    groupId: null;
    couponId: string | null;
    originalPrice: bigint;
    currentPrice: bigint;
    discountAmount: bigint;
    payableAmount: bigint;
    expiresAt: Date;
    consumedAt: null;
  } = {
    id: quoteId,
    userId,
    courseId,
    purchaseKind: 'regular' as const,
    promotionId: null,
    groupId: null,
    couponId,
    originalPrice: 1_000n,
    currentPrice: 1_000n,
    discountAmount: 1_000n,
    payableAmount: 0n,
    expiresAt: new Date('2026-11-27T08:10:00.000Z'),
    consumedAt: null,
  };
  const repository = {
    transaction: jest.fn(async (work: (client: unknown) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await work(transaction);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    }),
    lockQuote: jest.fn(async () => quote),
    findOrderByQuote: jest.fn(async () => null),
    findPublishedCourseInTransaction: jest.fn(async () => ({ id: courseId })),
    hasEntitlement: jest.fn(async () => null),
    createOrder: jest.fn(async (client: unknown, data: unknown) => {
      expect(client).toBe(transaction);
      state.orders.push(data);
      return data;
    }),
    consumeQuote: jest.fn(async (client: unknown) => {
      expect(client).toBe(transaction);
      state.quoteConsumed = true;
    }),
    event: jest.fn(),
  };
  const coupons = {
    reserve: jest.fn(async (client: unknown) => {
      expect(client).toBe(transaction);
      return { id: couponId };
    }),
    use: jest.fn(async (client: unknown) => {
      expect(client).toBe(transaction);
      state.couponUsed = true;
    }),
  };

  beforeEach(() => {
    state = { orders: [], quoteConsumed: false, couponUsed: false };
    jest.clearAllMocks();
  });

  it('rolls back order, quote consumption and coupon use when entitlement grant fails', async () => {
    const entitlements = {
      grant: jest.fn(async (client: unknown) => {
        expect(client).toBe(transaction);
        throw new Error('injected entitlement failure');
      }),
    };
    const service = new OrdersService(
      repository as never,
      new PricingService(),
      coupons as never,
      entitlements as never,
      () => now,
    );

    await expect(service.create(userId, quoteId)).rejects.toThrow('injected entitlement failure');
    expect(state).toEqual({ orders: [], quoteConsumed: false, couponUsed: false });
  });

  it('creates a positive order with a fifteen-minute server-side expiry', async () => {
    const positiveQuote = { ...quote, couponId: null, discountAmount: 0n, payableAmount: 1_000n };
    repository.lockQuote.mockResolvedValueOnce(positiveQuote);
    const service = new OrdersService(
      repository as never,
      new PricingService(),
      coupons as never,
      { grant: jest.fn() } as never,
      () => now,
    );

    const result = (await service.create(userId, quoteId)) as { status: string; expiresAt: Date };

    expect(result.status).toBe('pending_payment');
    expect(result.expiresAt.toISOString()).toBe('2026-11-27T08:15:00.000Z');
  });

  it('cancels an expired pending order once and restores its coupon once', async () => {
    const expired = {
      id: '550e8400-e29b-41d4-a716-446655440004',
      userId,
      couponId,
      status: 'pending_payment',
      expiresAt: new Date('2026-11-27T07:59:00.000Z'),
    };
    const cleanupRepository = {
      transaction: (work: (client: unknown) => Promise<unknown>) => work(transaction),
      expiredPendingIds: jest.fn(async () => [{ id: expired.id }]),
      findOrder: jest.fn(async () => expired),
      updateOrder: jest.fn(async () => {
        expired.status = 'cancelled';
      }),
      event: jest.fn(),
    };
    const cleanupCoupons = { restore: jest.fn() };
    const service = new OrdersService(
      cleanupRepository as never,
      new PricingService(),
      cleanupCoupons as never,
      {} as never,
      () => now,
    );

    await expect(service.expirePending(100)).resolves.toMatchObject({ processed: 1 });
    await expect(service.expirePending(100)).resolves.toMatchObject({ processed: 0 });
    expect(cleanupCoupons.restore).toHaveBeenCalledTimes(1);
  });
});
