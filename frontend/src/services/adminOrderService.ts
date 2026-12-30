import { getAdminOrderRequest, listAdminOrdersRequest } from '@/api/adminOrders'

export type {
  AdminOrder, AdminOrderDetail, AdminOrderFilters, AdminOrderPage,
  AdminOrderStatus, AdminOrderTimeRange,
} from '@/api/adminOrders'

export const listAdminOrders = listAdminOrdersRequest
export const getAdminOrder = getAdminOrderRequest
