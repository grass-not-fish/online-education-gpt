import { apiClient } from './client'
import type { HomePromotionsDto, PromotionDto, PromotionListDto } from './dto'
import type { OrderDto } from './dto'

export interface GroupPurchaseResult { id: string; status: string; memberCount: number; order: OrderDto }
export const startGroupRequest = async (id: string, quoteId: string, key: string): Promise<GroupPurchaseResult> =>
  (await apiClient.post<GroupPurchaseResult>(`/group-buys/${encodeURIComponent(id)}/groups`, { quoteId }, { headers: { 'Idempotency-Key': key } })).data
export const joinGroupRequest = async (id: string, quoteId: string, key: string): Promise<GroupPurchaseResult> =>
  (await apiClient.post<GroupPurchaseResult>(`/groups/${encodeURIComponent(id)}/join`, { quoteId }, { headers: { 'Idempotency-Key': key } })).data
export const purchaseSeckillRequest = async (id: string, quoteId: string, key: string): Promise<OrderDto> =>
  (await apiClient.post<OrderDto>(`/seckills/${encodeURIComponent(id)}/purchase`, { quoteId }, { headers: { 'Idempotency-Key': key } })).data

export interface PublicPromotionBase {
  id: string
  courseId: string
  title: string
  price: number
  startAt: string
  endAt: string
  lifecycle: 'upcoming' | 'active' | 'ended'
}

export type PublicPromotion =
  | (PublicPromotionBase & { type: 'group-buy'; targetSize: number; groups: NonNullable<PromotionDto['groups']> })
  | (PublicPromotionBase & { type: 'seckill'; totalStock: number; remainingStock: number })

const mapPromotion = (dto: PromotionDto): PublicPromotion => {
  const base = { id: dto.id, courseId: dto.courseId, title: dto.title, price: dto.price, startAt: dto.startAt, endAt: dto.endAt, lifecycle: dto.lifecycle }
  if (dto.type === 'group-buy') {
    if (!dto.groupBuyRule) throw new Error(`Missing groupBuyRule: ${dto.id}`)
    return { ...base, type: 'group-buy', targetSize: dto.groupBuyRule.targetSize, groups: dto.groups ?? [] }
  }
  if (!dto.seckillRule) throw new Error(`Missing seckillRule: ${dto.id}`)
  return { ...base, type: 'seckill', totalStock: dto.seckillRule.totalStock, remainingStock: dto.seckillRule.remainingStock }
}

export const listHomePromotions = async (): Promise<HomePromotionsDto> =>
  (await apiClient.get<HomePromotionsDto>('/home/promotions')).data

export const listPublicPromotions = async (type: 'group-buy' | 'seckill'): Promise<{ items: PublicPromotion[]; serverTime: string }> => {
  const { data } = await apiClient.get<PromotionListDto>(type === 'group-buy' ? '/group-buys' : '/seckills')
  return { items: data.items.map(mapPromotion), serverTime: data.serverTime }
}

export const getPublicPromotion = async (type: 'group-buy' | 'seckill', id: string): Promise<{ item: PublicPromotion; serverTime: string }> => {
  const { data } = await apiClient.get<PromotionDto>(`${type === 'group-buy' ? '/group-buys' : '/seckills'}/${encodeURIComponent(id)}`)
  if (!data.serverTime) throw new Error(`Missing serverTime: ${id}`)
  return { item: mapPromotion(data), serverTime: data.serverTime }
}
