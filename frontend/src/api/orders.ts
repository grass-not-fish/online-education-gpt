import { apiClient } from './client'
import type { OrderDto, Page, QuoteDto } from './dto'

export interface OrderQuoteInput {
  courseId: string
  couponId?: string
  purchaseKind: 'regular' | 'group-buy' | 'seckill'
  promotionId?: string
  groupId?: string
}
export const quoteOrderRequest = async (input: OrderQuoteInput): Promise<QuoteDto> =>
  (await apiClient.post<QuoteDto>('/orders/quotes', input)).data
export const createOrderRequest = async (quoteId: string, key: string): Promise<OrderDto> =>
  (await apiClient.post<OrderDto>('/orders', { quoteId }, { headers: { 'Idempotency-Key': key } })).data
export const payOrderRequest = async (orderId: string, key: string): Promise<OrderDto> =>
  (await apiClient.post<OrderDto>(`/payments/${encodeURIComponent(orderId)}/simulate`, undefined,
    { headers: { 'Idempotency-Key': key } })).data
export const listOrdersPage = async (page = 1): Promise<Page<OrderDto>> =>
  (await apiClient.get<Page<OrderDto>>('/me/orders', { params: { page, pageSize: 20 } })).data
