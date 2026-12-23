import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, afterEach, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { useCheckoutStore } from '@/stores/checkoutStore'

const original = apiClient.defaults.adapter
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => { apiClient.defaults.adapter = original })
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

it('quotes a group join and retries one submission with the same key', async () => {
  const keys: string[] = []
  let rejectFirst: ((error: Error) => void) | undefined
  apiClient.defaults.adapter = (async (config) => {
    if (config.url === '/courses/c1') return ok(config, { id: 'c1', title: '课程', type: 'video',
      coverFileId: null, summary: '', instructor: '讲师', originalPrice: 1000, salePrice: 800,
      status: 'published', createdAt: '', descriptionHtml: '', chapters: [], entitlement: {} })
    if (config.url === '/group-buys/p1') return ok(config, { id: 'p1', courseId: 'c1', title: '团',
      type: 'group-buy', price: 500, startAt: '2020-01-01', endAt: '2099-01-01',
      lifecycle: 'active', groupBuyRule: { targetSize: 2 }, groups: [], serverTime: new Date().toISOString() })
    if (config.url === '/orders/usable-coupons') return ok(config, { items: [] })
    if (config.url === '/orders/quotes') {
      expect(JSON.parse(config.data as string)).toMatchObject({ purchaseKind: 'group-buy', promotionId: 'p1', groupId: 'g1' })
      return ok(config, { id: 'q1', courseId: 'c1', originalPrice: 1000, currentPrice: 500,
        discountAmount: 0, payableAmount: 500, expiresAt: '2099-01-01T00:00:00Z' })
    }
    if (config.url === '/groups/g1/join') {
      keys.push(String(config.headers.get('Idempotency-Key')))
      if (keys.length === 1) return new Promise((_resolve, reject) => { rejectFirst = reject })
      return ok(config, { status: 'forming', order: { id: 'o1', courseId: 'c1', purchaseKind: 'group_buy',
        originalPrice: 1000, currentPrice: 500, discountAmount: 0, payableAmount: 500,
        status: 'pending_group', createdAt: '' } })
    }
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const store = useCheckoutStore()
  await store.load('u1', 'c1', { purchaseKind: 'group-buy', promotionId: 'p1', groupId: 'g1' })
  expect(store.apiQuote?.id).toBe('q1')
  const first = store.submit('u1')
  await expect(store.submit('u1')).rejects.toThrow()
  expect(keys).toHaveLength(1)
  rejectFirst?.(new Error('timeout'))
  await expect(first).rejects.toThrow()
  await expect(store.submit('u1')).resolves.toMatchObject({ id: 'o1', status: 'pending-group' })
  expect(store.groupStatus).toBe('forming')
  expect(keys[1]).toBe(keys[0])
})
