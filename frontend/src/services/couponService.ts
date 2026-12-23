import { claimCouponRequest, listClaimableRequest, listMyCouponsRequest, listUsableCouponsRequest } from '@/api/coupons'
import type { ClaimableDto, CouponDetailDto } from '@/api/coupons'
import type { CouponTemplate } from '@/types/commerce'
export const listApiClaimableCoupons = (courseId: string): Promise<ClaimableDto[]> =>
  listClaimableRequest(courseId)
export const claimApiCoupon = (templateId: string, key: string) =>
  claimCouponRequest(templateId, key)
export const listApiUserCoupons = async (): Promise<CouponDetailDto[]> => {
  const items: CouponDetailDto[] = []
  for (let page = 1; ; page += 1) {
    const result = await listMyCouponsRequest(page)
    items.push(...result.items)
    if (items.length >= result.total || result.items.length === 0) return items
  }
}
export const listApiUsableCoupons = (courseId: string) => listUsableCouponsRequest(courseId)

export interface CreateCouponInput {
  name: string
  amount: number
  startAt: string
  endAt: string
  courseIds: string[]
  totalQuantity: number
  enabled?: boolean
}

export type UpdateCouponInput = Omit<CreateCouponInput, 'enabled'>

import { createAdminCoupon, enableAdminCoupon, getAdminCoupon, listAdminCoupons, updateAdminCoupon } from '@/api/adminDomains'
import type { AdminCoupon } from '@/api/adminDomains'
const adminCoupons = new Map<string, AdminCoupon>()
const rememberCoupon = (item: AdminCoupon): AdminCoupon => { adminCoupons.set(item.id, item); return item }
export const listCouponTemplates = async (): Promise<CouponTemplate[]> =>
  (await listAdminCoupons()).map(rememberCoupon)
export const getCouponTemplate = async (id: string): Promise<CouponTemplate | null> =>
  rememberCoupon(await getAdminCoupon(id))
export const createCoupon = (input: CreateCouponInput, key: string = crypto.randomUUID()): Promise<CouponTemplate> =>
  createAdminCoupon(input, key).then(rememberCoupon)
export const updateCoupon = async (id: string, input: UpdateCouponInput): Promise<CouponTemplate> => {
  const current = adminCoupons.get(id) ?? rememberCoupon(await getAdminCoupon(id))
  return rememberCoupon(await updateAdminCoupon(id, input, current.version))
}
export const setCouponEnabled = async (id: string, enabled: boolean, version?: number): Promise<CouponTemplate> => {
  const current = adminCoupons.get(id) ?? (version === undefined ? rememberCoupon(await getAdminCoupon(id)) : null)
  return rememberCoupon(await enableAdminCoupon(id, enabled, version ?? current!.version))
}
