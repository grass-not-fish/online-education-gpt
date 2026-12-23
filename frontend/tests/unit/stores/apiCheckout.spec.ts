import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { useCheckoutStore } from '@/stores/checkoutStore'

const original = apiClient.defaults.adapter
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => { apiClient.defaults.adapter = original })
const course = { id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介',
  instructor: '讲师', originalPrice: 1000, salePrice: 800, status: 'published',
  createdAt: '2026-12-01T00:00:00Z', descriptionHtml: '<p>介绍</p>', chapters: [],
  entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null } }
const order = { id: 'o1', courseId: 'c1', purchaseKind: 'regular', originalPrice: 1000,
  currentPrice: 800, discountAmount: 0, payableAmount: 800, status: 'pending_payment',
  createdAt: '2026-12-01T00:00:00Z' }
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

describe('regular API checkout', () => {
  it('uses the newest quote after switching coupons', async () => {
    const coupons: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/courses/c1') return ok(config, course)
      if (config.url === '/orders/usable-coupons') return ok(config, { items: [
        { coupon: { id: 'uc1' } }, { coupon: { id: 'uc2' } },
      ], serverTime: '2026-12-01T00:00:00Z' })
      if (config.url === '/orders/quotes') {
        const body = JSON.parse(config.data as string) as { couponId?: string }
        coupons.push(body.couponId ?? '')
        return ok(config, { id: `q${coupons.length}`, courseId: 'c1', originalPrice: 1000,
          currentPrice: 800, discountAmount: 0, payableAmount: 800,
          expiresAt: '2099-01-01T00:00:00Z' })
      }
      return ok(config, order)
    }) satisfies AxiosAdapter
    const store = useCheckoutStore()
    await store.load('u1', 'c1')
    await store.selectCoupon('u1', 'uc1')
    await store.selectCoupon('u1', 'uc2')
    expect(coupons).toEqual(['', 'uc1', 'uc2'])
    expect(store.apiQuote?.id).toBe('q3')
  })
  it('does not pay a zero-price order', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      if (config.url === '/courses/c1') return ok(config, course)
      if (config.url === '/orders/usable-coupons') return ok(config, { items: [], serverTime: '' })
      if (config.url === '/orders/quotes') return ok(config, { id: 'q1', courseId: 'c1',
        originalPrice: 1000, currentPrice: 800, discountAmount: 800, payableAmount: 0,
        expiresAt: '2099-01-01T00:00:00Z' })
      return ok(config, { ...order, payableAmount: 0, status: 'paid' })
    }) satisfies AxiosAdapter
    const store = useCheckoutStore()
    await store.load('u1', 'c1')
    await expect(store.submit('u1')).resolves.toMatchObject({ status: 'paid', paidAmount: 0 })
    expect(paths).not.toContain('/payments/o1/simulate')
  })
  it('sends one order while pending and reuses the key after a failed request', async () => {
    const keys: string[] = []
    let rejectOrder: ((reason: Error) => void) | undefined
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/courses/c1') return ok(config, course)
      if (config.url === '/orders/usable-coupons') return ok(config, { items: [], serverTime: '' })
      if (config.url === '/orders/quotes') return ok(config, { id: 'q1', courseId: 'c1',
        originalPrice: 1000, currentPrice: 800, discountAmount: 0, payableAmount: 800,
        expiresAt: '2099-01-01T00:00:00Z' })
      if (config.url === '/orders') {
        keys.push(String(config.headers.get('Idempotency-Key')))
        if (keys.length === 1) return new Promise((_resolve, reject) => { rejectOrder = reject })
        return ok(config, order)
      }
      return ok(config, { ...order, status: 'paid' })
    }) satisfies AxiosAdapter
    const store = useCheckoutStore()
    await store.load('u1', 'c1')
    const first = store.submit('u1')
    await expect(store.submit('u1')).rejects.toThrow('订单信息已失效')
    expect(keys).toHaveLength(1)
    rejectOrder?.(new Error('网络中断'))
    await expect(first).rejects.toThrow()
    await expect(store.submit('u1')).resolves.toMatchObject({ status: 'paid' })
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])
  })
  it('keeps the last coupon quote when responses arrive out of order', async () => {
    let resolveOld: ((value: ReturnType<typeof ok>) => void) | undefined
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/courses/c1') return ok(config, course)
      if (config.url === '/orders/usable-coupons') return ok(config, { items: [
        { coupon: { id: 'uc1' } }, { coupon: { id: 'uc2' } },
      ], serverTime: '' })
      const body = JSON.parse(config.data as string) as { couponId?: string }
      if (body.couponId === 'uc1') return new Promise((resolve) => { resolveOld = resolve })
      return ok(config, { id: body.couponId === 'uc2' ? 'q-new' : 'q-initial',
        courseId: 'c1', originalPrice: 1000, currentPrice: 800, discountAmount: 0,
        payableAmount: 800, expiresAt: '2099-01-01T00:00:00Z' })
    }) satisfies AxiosAdapter
    const store = useCheckoutStore()
    await store.load('u1', 'c1')
    const old = store.selectCoupon('u1', 'uc1')
    await store.selectCoupon('u1', 'uc2')
    resolveOld?.(ok({} as Parameters<AxiosAdapter>[0], { id: 'q-old', courseId: 'c1',
      originalPrice: 1000, currentPrice: 800, discountAmount: 0, payableAmount: 800,
      expiresAt: '2099-01-01T00:00:00Z' }))
    await old
    expect(store.apiQuote?.id).toBe('q-new')
    expect(store.selectedCouponId).toBe('uc2')
  })
})
