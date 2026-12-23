import type { CouponDisplayStatus } from '../coupon-policy';

export interface CouponTemplateResponse {
  id: string;
  name: string;
  amount: number;
  startAt: Date;
  endAt: Date;
  courseIds: string[];
  totalQuantity: number;
  perUserLimit: number;
  enabled: boolean;
  activationVersion: number;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserCouponResponse {
  id: string;
  templateId: string;
  userId: string;
  activationVersion: number;
  status: CouponDisplayStatus;
  claimedAt: Date;
  usedAt: Date | null;
  orderId: string | null;
}
