import { apiClient } from './client'
import type { Page } from './dto'

export interface CouponTemplateDto {
  id: string; name: string; amount: number; startAt: string; endAt: string
  courseIds: string[]; enabled: boolean; activationVersion: number
}
export interface UserCouponDto {
  id: string; templateId: string; userId: string; status: 'unused' | 'used' | 'restored' | 'invalidated' | 'expired'
  claimedAt: string; usedAt: string | null; activationVersion: number
}
export interface CouponDetailDto { coupon: UserCouponDto; template: CouponTemplateDto }
export interface ClaimableDto { template: CouponTemplateDto; claimed: boolean }

export const listClaimableRequest = async (courseId: string): Promise<ClaimableDto[]> => {
  const { data } = await apiClient.get<{ items: ClaimableDto[]; serverTime: string }>(
    `/courses/${encodeURIComponent(courseId)}/claimable-coupons`,
  )
  if (!Array.isArray(data.items)) throw new Error('优惠券响应格式错误')
  return data.items
}

export const claimCouponRequest = async (templateId: string, key: string): Promise<UserCouponDto> =>
  (await apiClient.post<UserCouponDto>('/me/coupons', { templateId }, {
    headers: { 'Idempotency-Key': key },
  })).data

export const listMyCouponsRequest = async (page = 1): Promise<Page<CouponDetailDto>> =>
  (await apiClient.get<Page<CouponDetailDto>>('/me/coupons', { params: { page, pageSize: 20 } })).data

export const listUsableCouponsRequest = async (courseId: string): Promise<CouponDetailDto[]> =>
  (await apiClient.get<{ items: CouponDetailDto[]; serverTime: string }>('/orders/usable-coupons', { params: { courseId } })).data.items
