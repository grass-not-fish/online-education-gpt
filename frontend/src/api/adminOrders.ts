import { apiClient } from './client'

export type AdminOrderStatus = 'pending_payment' | 'pending_group' | 'paid' | 'cancelled' | 'refunded'
export type AdminOrderTimeRange = 'week' | 'fifteen_days' | 'month' | 'older'

export interface AdminOrder {
  id: string
  orderNo: string
  userId: string
  courseId: string
  purchaseKind: 'regular' | 'group_buy' | 'seckill'
  promotionId: string | null
  groupId: string | null
  couponId: string | null
  originalPrice: number
  currentPrice: number
  discountAmount: number
  payableAmount: number
  status: AdminOrderStatus
  expiresAt: string | null
  paidAt: string | null
  refundedAt: string | null
  createdAt: string
  course: { id: string; title: string }
  user: { id: string; nickname: string; email: string }
  promotion: { id: string; title: string } | null
  coupon: { id: string; template: { name: string } } | null
}

export interface AdminOrderDetail extends AdminOrder {
  quoteId: string
  events: Array<{ id: string; fromStatus: AdminOrderStatus | null; toStatus: AdminOrderStatus;
    reason: string; createdAt: string }>
}

export interface AdminOrderFilters {
  courseName: string
  username: string
  status: AdminOrderStatus | ''
  timeRange: AdminOrderTimeRange | ''
  page: number
}

export interface AdminOrderPage {
  items: AdminOrder[]
  page: number
  pageSize: number
  total: number
}

export const listAdminOrdersRequest = async (filters: AdminOrderFilters): Promise<AdminOrderPage> =>
  (await apiClient.get<AdminOrderPage>('/admin/orders', { params: {
    page: filters.page,
    pageSize: 20,
    ...(filters.courseName.trim() ? { courseName: filters.courseName.trim() } : {}),
    ...(filters.username.trim() ? { username: filters.username.trim() } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.timeRange ? { timeRange: filters.timeRange } : {}),
  } })).data

export const getAdminOrderRequest = async (id: string): Promise<AdminOrderDetail> =>
  (await apiClient.get<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(id)}`)).data
