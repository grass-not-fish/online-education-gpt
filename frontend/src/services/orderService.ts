import { createOrderRequest, listOrdersPage, payOrderRequest, quoteOrderRequest } from '@/api/orders'
import { fromDtoOrderStatus, fromDtoPurchaseKind } from '@/api/mappers'
import type { OrderDto, QuoteDto } from '@/api/dto'
import type { Order, PurchaseKind } from '@/types/commerce'
export interface ApiOrderQuote {
  id: string; courseId: string; originalPrice: number; currentPrice: number
  discount: number; paidAmount: number; expiresAt: string
}
export const quoteApiOrder = async (courseId: string, couponId: string | null,
  context: { purchaseKind: PurchaseKind; promotionId?: string | null; groupId?: string | null } = { purchaseKind: 'regular' }): Promise<ApiOrderQuote> => {
  const dto: QuoteDto = await quoteOrderRequest({ courseId, purchaseKind: context.purchaseKind,
    ...(context.promotionId ? { promotionId: context.promotionId } : {}),
    ...(context.groupId ? { groupId: context.groupId } : {}),
    ...(couponId ? { couponId } : {}) })
  return { id: dto.id, courseId: dto.courseId, originalPrice: dto.originalPrice,
    currentPrice: dto.currentPrice, discount: dto.discountAmount,
    paidAmount: dto.payableAmount, expiresAt: dto.expiresAt }
}
export const mapApiOrder = (dto: OrderDto, userId: string): Order => ({
  id: dto.id, userId, courseId: dto.courseId, purchaseKind: fromDtoPurchaseKind(dto.purchaseKind),
  promotionId: dto.promotionId ?? null, couponId: dto.couponId ?? null, originalPrice: dto.originalPrice,
  currentPrice: dto.currentPrice, discount: dto.discountAmount, paidAmount: dto.payableAmount,
  status: fromDtoOrderStatus(dto.status), createdAt: dto.createdAt,
})
export const createApiOrder = async (userId: string, quoteId: string, key: string): Promise<Order> =>
  mapApiOrder(await createOrderRequest(quoteId, key), userId)
export const payApiOrder = async (userId: string, orderId: string, key: string): Promise<Order> =>
  mapApiOrder(await payOrderRequest(orderId, key), userId)
export const listApiOrders = async (userId: string): Promise<Order[]> => {
  const orders: Order[] = []
  for (let page = 1; ; page += 1) {
    const result = await listOrdersPage(page)
    orders.push(...result.items.map((item) => mapApiOrder(item, userId)))
    if (orders.length >= result.total || result.items.length === 0) return orders
  }
}
export const getApiOrder = async (userId: string, id: string): Promise<Order | null> =>
  (await listApiOrders(userId)).find((order) => order.id === id) ?? null

