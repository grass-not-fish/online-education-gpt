/* eslint-disable @typescript-eslint/require-await */
import { PromotionsService } from '../../../src/modules/promotions/promotions.service';

describe('PromotionsService responses and lifecycle', () => {
  const now = new Date('2026-11-27T08:00:00.000Z');

  it('returns JSON-safe money for real-shaped public promotion records', async () => {
    const repository = {
      listPublic: jest.fn(async () => [
        {
          id: 'promotion',
          type: 'seckill',
          price: 1_500n,
          startAt: new Date('2026-11-27T07:00:00.000Z'),
          endAt: new Date('2026-11-27T09:00:00.000Z'),
          cancelledAt: null,
          course: { id: 'course', title: '课程', status: 'published', originalPrice: 5_000n },
          groupBuyRule: null,
          seckillRule: { totalStock: 10, remainingStock: 3 },
        },
      ]),
    };
    const service = new PromotionsService(repository as never, {} as never, () => now);
    const response = await service.listPublic('seckill');
    expect(() => JSON.stringify(response)).not.toThrow();
    expect(response.items[0]).toMatchObject({ price: 1_500, course: { originalPrice: 5_000 } });
  });

  it('does not republish a cancelled activity', async () => {
    const repository = {
      find: jest.fn(async () => ({
        id: 'promotion',
        type: 'seckill',
        price: 1_500n,
        state: 'cancelled',
        startAt: new Date('2026-11-27T09:00:00.000Z'),
        endAt: new Date('2026-11-27T10:00:00.000Z'),
        cancelledAt: new Date('2026-11-27T07:00:00.000Z'),
      })),
      setState: jest.fn(),
    };
    const service = new PromotionsService(repository as never, {} as never, () => now);
    await expect(service.setVisibility('promotion', 1, 'published')).rejects.toMatchObject({
      response: { code: 'PROMOTION_NOT_MUTABLE' },
    });
    expect(repository.setState).not.toHaveBeenCalled();
  });
});
