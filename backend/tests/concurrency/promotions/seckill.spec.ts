/* eslint-disable @typescript-eslint/require-await */
import { ConflictException } from '@nestjs/common';

import { SeckillService } from '../../../src/modules/promotions/seckill.service';

describe('seckill transaction', () => {
  it('allows exactly totalStock purchases and leaves rejected coupons untouched', async () => {
    let stock = 2;
    const orders: string[] = [];
    const usedCoupons: string[] = [];
    const repository = {
      transaction: async (work: (transaction: object) => Promise<unknown>) => work({}),
      activePromotionForUpdate: jest.fn(async () => ({
        id: 'promotion',
        type: 'seckill',
        courseId: 'course',
        seckillRule: { remainingStock: 2 },
      })),
      decrementStock: jest.fn(async () => (stock > 0 ? ((stock -= 1), true) : false)),
    };
    const orderService = {
      createPaidPromotionOrder: jest.fn(async (_tx: object, input: { userId: string }) => {
        if (orders.includes(input.userId)) throw new ConflictException();
        orders.push(input.userId);
        usedCoupons.push(input.userId);
        return { id: `order-${input.userId}`, userId: input.userId };
      }),
    };
    const service = new SeckillService(
      repository as never,
      orderService as never,
      () => new Date('2026-11-27T08:00:00.000Z'),
    );

    const results = await Promise.allSettled(
      ['one', 'two', 'three', 'four'].map((userId) =>
        service.purchase(userId, 'promotion', `quote-${userId}`),
      ),
    );

    expect(results.filter(({ status }) => status === 'fulfilled')).toHaveLength(2);
    expect(stock).toBe(0);
    expect(orders).toHaveLength(2);
    expect(usedCoupons).toEqual(orders);
  });
});
