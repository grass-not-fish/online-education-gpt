export type CouponStoredStatus = 'unused' | 'used' | 'restored' | 'invalidated';
export type CouponDisplayStatus = CouponStoredStatus | 'expired';

export interface CouponTemplatePolicyInput {
  name: string;
  amount: number;
  startAt: string;
  endAt: string;
  courseIds: string[];
  totalQuantity: number;
}

export class CouponPolicyError extends Error {}

export function normalizeCouponTemplateInput(
  input: CouponTemplatePolicyInput,
  publishedCourseIds: ReadonlySet<string>,
) {
  const name = input.name.trim();
  if (!name) throw new CouponPolicyError('请输入优惠券名称');
  if (!Number.isSafeInteger(input.amount) || input.amount <= 0) {
    throw new CouponPolicyError('抵扣金额必须使用正整数分');
  }
  if (!Number.isSafeInteger(input.totalQuantity) || input.totalQuantity <= 0) {
    throw new CouponPolicyError('发放总量必须是正整数');
  }
  const startAt = new Date(input.startAt);
  const endAt = new Date(input.endAt);
  if (!Number.isFinite(startAt.getTime()) || !Number.isFinite(endAt.getTime())) {
    throw new CouponPolicyError('优惠券时间无效');
  }
  if (endAt <= startAt) throw new CouponPolicyError('失效时间必须晚于生效时间');
  const courseIds = [...new Set(input.courseIds)];
  if (courseIds.length === 0) throw new CouponPolicyError('请至少选择一门适用课程');
  if (courseIds.some((id) => !publishedCourseIds.has(id))) {
    throw new CouponPolicyError('优惠券只能选择已发布课程');
  }
  return { ...input, name, amount: input.amount, startAt, endAt, courseIds };
}

export function calculateCouponPrice(currentPrice: number, couponAmounts: number[]) {
  if (couponAmounts.length > 1) throw new CouponPolicyError('每笔订单最多使用一张优惠券');
  const discount = Math.min(currentPrice, couponAmounts[0] ?? 0);
  return { discount, paidAmount: currentPrice - discount };
}

export function couponDisplayStatus(
  status: CouponStoredStatus,
  endAt: Date,
  serverTime: Date,
): CouponDisplayStatus {
  return (status === 'unused' || status === 'restored') && serverTime >= endAt ? 'expired' : status;
}
