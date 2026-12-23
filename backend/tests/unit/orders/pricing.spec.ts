import { PricingService } from '../../../src/modules/orders/pricing.service';

describe('PricingService', () => {
  const pricing = new PricingService();

  it('uses the server sale price and applies at most one coupon without going below zero', () => {
    expect(pricing.calculate(5_000, 3_000, 1_200)).toEqual({
      originalPrice: 5_000,
      currentPrice: 3_000,
      discountAmount: 1_200,
      payableAmount: 1_800,
    });
    expect(pricing.calculate(5_000, 3_000, 9_999)).toEqual({
      originalPrice: 5_000,
      currentPrice: 3_000,
      discountAmount: 3_000,
      payableAmount: 0,
    });
  });

  it('expires quotes ten minutes from the server clock', () => {
    expect(pricing.expiresAt(new Date('2026-11-27T08:00:00.000Z')).toISOString()).toBe(
      '2026-11-27T08:10:00.000Z',
    );
  });

  it('uses the selected active promotion price rather than the course sale price', () => {
    expect(pricing.calculate(5_000, 1_500, 500)).toEqual({
      originalPrice: 5_000,
      currentPrice: 1_500,
      discountAmount: 500,
      payableAmount: 1_000,
    });
  });
});
