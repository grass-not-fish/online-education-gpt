import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { createOrderRequest, quoteOrderRequest } from '@/api/orders'
import { listApiOrders } from '@/services/orderService'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
describe('order API', () => {
  it('sends the selected coupon to quote and only quoteId to order creation', async () => {
    const requests: Array<{ url: string; body: unknown; key: string | undefined }> = []
    apiClient.defaults.adapter = (async (config) => {
      requests.push({ url: config.url ?? '', body: JSON.parse(config.data as string),
        key: config.headers.get('Idempotency-Key')?.toString() })
      return { config, data: config.url === '/orders/quotes' ? { id: 'q1' } : { id: 'o1' },
        status: 201, statusText: 'Created', headers: {} }
    }) satisfies AxiosAdapter
    await quoteOrderRequest({ courseId: 'c1', couponId: 'uc1', purchaseKind: 'regular' })
    await createOrderRequest('q1', 'attempt-1')
    expect(requests).toMatchObject([
      { url: '/orders/quotes', body: { courseId: 'c1', couponId: 'uc1', purchaseKind: 'regular' } },
      { url: '/orders', body: { quoteId: 'q1' }, key: 'attempt-1' },
    ])
  })
  it('loads paged server orders and maps their payment status', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      items: [{ id: 'o1', courseId: 'c1', purchaseKind: 'regular', status: 'pending_payment',
        originalPrice: 1000, currentPrice: 800, discountAmount: 100, payableAmount: 700,
        createdAt: '2026-12-01T00:00:00Z' }], page: 1, pageSize: 20, total: 1,
    }, status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    await expect(listApiOrders('u1')).resolves.toMatchObject([
      { id: 'o1', status: 'pending-payment', discount: 100, paidAmount: 700 },
    ])
  })
})
