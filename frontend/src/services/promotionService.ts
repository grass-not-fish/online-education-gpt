import { getPublicPromotion, listPublicPromotions } from '@/api/promotions'
import type { Promotion, PromotionType, TimedState } from '@/types/promotion'
import { getTimedState } from '@/utils/time'
export const listPublicPromotionPage = listPublicPromotions
export const getPublishedPromotion = getPublicPromotion
interface PromotionInputBase {
  courseId: string
  title: string
  price: number
  startAt: string
  endAt: string
}

export interface CreateGroupBuyPromotionInput extends PromotionInputBase {
  type: 'group-buy'
  targetSize: number
}

export interface CreateSeckillPromotionInput extends PromotionInputBase {
  type: 'seckill'
  totalStock: number
}

export type CreatePromotionInput =
  | CreateGroupBuyPromotionInput
  | CreateSeckillPromotionInput

export type UpdatePromotionInput =
  | Omit<CreateGroupBuyPromotionInput, 'courseId'>
  | Omit<CreateSeckillPromotionInput, 'courseId'>

export const getPromotionState = (promotion: Promotion, now: Date = new Date()): TimedState => getTimedState(promotion.startAt, promotion.endAt, now)
import { changeAdminPromotion, createAdminPromotion, listAdminPromotions, updateAdminPromotion } from '@/api/adminDomains'
import type { AdminPromotion } from '@/api/adminDomains'
const adminPromotions = new Map<string, AdminPromotion>()
const remember = (item: AdminPromotion): AdminPromotion => { adminPromotions.set(item.id, item); return item }
export const listPromotions = async (type?: PromotionType): Promise<Promotion[]> =>
  (await listAdminPromotions()).map(remember).filter((item) => !type || item.type === type)
export const getPromotion = async (id: string): Promise<Promotion | null> =>
  adminPromotions.get(id) ?? (await listPromotions()).find((item) => item.id === id) ?? null
export const createPromotion = (input: CreatePromotionInput, key: string = crypto.randomUUID()): Promise<Promotion> =>
  createAdminPromotion(input, key).then(remember)
export const updatePromotion = async (id: string, input: UpdatePromotionInput, _now?: Date): Promise<Promotion> => {
  void _now
  const current = adminPromotions.get(id) ?? await getPromotion(id) as AdminPromotion | null
  if (!current) throw new Error('活动不存在')
  return remember(await updateAdminPromotion(id, current.courseId, input, current.version))
}
export const cancelPromotion = async (id: string, _now?: Date): Promise<Promotion> => {
  void _now
  const current = adminPromotions.get(id) ?? await getPromotion(id) as AdminPromotion | null
  if (!current) throw new Error('活动不存在')
  return remember(await changeAdminPromotion(id, 'cancel', current.version))
}
export const publishPromotion = async (id: string): Promise<Promotion> => {
  const current = adminPromotions.get(id) ?? await getPromotion(id) as AdminPromotion | null
  if (!current) throw new Error('活动不存在')
  return remember(await changeAdminPromotion(id, 'publish', current.version))
}
