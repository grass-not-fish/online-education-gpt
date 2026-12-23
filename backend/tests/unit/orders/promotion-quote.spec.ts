/* eslint-disable @typescript-eslint/require-await */
import { PricingService } from '../../../src/modules/orders/pricing.service';
import { OrdersService } from '../../../src/modules/orders/orders.service';

describe('promotion quotes', () => {
  const now = new Date('2026-11-27T08:00:00.000Z');
  const course = { id: 'course', originalPrice: 5_000n, salePrice: 3_000n };
  const repository = {
    findPublishedCourse: jest.fn(async () => course),
    transaction: (work: (transaction: object) => Promise<unknown>) => work({}),
    createQuote: jest.fn(async (data: object) => ({ id: 'quote', ...data })),
  };
  const entitlements = { canLearn: jest.fn(async () => ({ purchased: false })) };
  const coupons = { reserve: jest.fn() };
  const promotionPricing = {
    findActive: jest.fn(async () => ({ id: 'promotion', price: 1_500n })),
  };

  beforeEach(() => jest.clearAllMocks());

  it('stores the server promotion price and the selected group binding', async () => {
    const service = new OrdersService(
      repository as never,
      new PricingService(),
      coupons as never,
      entitlements as never,
      () => now,
      promotionPricing as never,
    );
    await service.quote('user', {
      courseId: 'course',
      purchaseKind: 'group-buy',
      promotionId: 'promotion',
      groupId: 'group',
    });
    expect(promotionPricing.findActive).toHaveBeenCalledWith(
      'promotion',
      'course',
      'group_buy',
      'group',
      now,
    );
    expect(repository.createQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        purchaseKind: 'group_buy',
        promotionId: 'promotion',
        groupId: 'group',
        currentPrice: 1_500n,
      }),
      expect.anything(),
    );
  });

  it('rejects an inactive or mismatched promotion without creating a quote', async () => {
    promotionPricing.findActive.mockResolvedValueOnce(null as never);
    const service = new OrdersService(
      repository as never,
      new PricingService(),
      coupons as never,
      entitlements as never,
      () => now,
      promotionPricing as never,
    );
    await expect(
      service.quote('user', {
        courseId: 'course',
        purchaseKind: 'seckill',
        promotionId: 'promotion',
      }),
    ).rejects.toMatchObject({ response: { code: 'PROMOTION_NOT_ACTIVE' } });
    expect(repository.createQuote).not.toHaveBeenCalled();
  });
});
