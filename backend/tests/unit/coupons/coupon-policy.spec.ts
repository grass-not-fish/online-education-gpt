import {
  calculateCouponPrice,
  couponDisplayStatus,
  normalizeCouponTemplateInput,
} from '../../../src/modules/coupons/coupon-policy';

const publishedCourseId = '550e8400-e29b-41d4-a716-446655440001';

describe('coupon policy', () => {
  const validInput = {
    name: ' 新学员立减券 ',
    amount: 2_000,
    startAt: '2026-11-27T00:00:00.000Z',
    endAt: '2026-12-27T00:00:00.000Z',
    courseIds: [publishedCourseId, publishedCourseId],
    totalQuantity: 100,
  };

  it('normalizes a positive integer amount, an increasing interval and published courses', () => {
    expect(normalizeCouponTemplateInput(validInput, new Set([publishedCourseId]))).toEqual({
      ...validInput,
      name: '新学员立减券',
      courseIds: [publishedCourseId],
      startAt: new Date(validInput.startAt),
      endAt: new Date(validInput.endAt),
    });
  });

  it.each([
    [{ ...validInput, amount: 0 }, '抵扣金额必须使用正整数分'],
    [{ ...validInput, amount: 1.5 }, '抵扣金额必须使用正整数分'],
    [{ ...validInput, endAt: validInput.startAt }, '失效时间必须晚于生效时间'],
    [{ ...validInput, courseIds: [] }, '请至少选择一门适用课程'],
    [
      { ...validInput, courseIds: ['550e8400-e29b-41d4-a716-446655440099'] },
      '优惠券只能选择已发布课程',
    ],
  ])('rejects invalid template input', (input, message) => {
    expect(() => normalizeCouponTemplateInput(input, new Set([publishedCourseId]))).toThrow(
      message,
    );
  });

  it('allows at most one coupon and floors the paid amount at zero', () => {
    expect(calculateCouponPrice(1_500, [2_000])).toEqual({ discount: 1_500, paidAmount: 0 });
    expect(() => calculateCouponPrice(1_500, [500, 300])).toThrow('每笔订单最多使用一张优惠券');
  });

  it('derives expiry only from the supplied server time', () => {
    expect(
      couponDisplayStatus(
        'unused',
        new Date('2026-11-27T02:00:00.000Z'),
        new Date('2026-11-27T01:59:59.999Z'),
      ),
    ).toBe('unused');
    expect(
      couponDisplayStatus(
        'unused',
        new Date('2026-11-27T02:00:00.000Z'),
        new Date('2026-11-27T02:00:00.000Z'),
      ),
    ).toBe('expired');
    expect(
      couponDisplayStatus(
        'used',
        new Date('2020-01-01T00:00:00.000Z'),
        new Date('2026-11-27T02:00:00.000Z'),
      ),
    ).toBe('used');
  });
});
