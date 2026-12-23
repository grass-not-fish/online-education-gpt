import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { claimCouponRequest } from '@/api/coupons'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
describe('coupon API', () => {
  it('claims by template ID without client-calculated amounts', async () => {
    apiClient.defaults.adapter = (async (config) => {
      expect(config.url).toBe('/me/coupons')
      expect(JSON.parse(config.data as string)).toEqual({ templateId: 't1' })
      return { config, data: { id: 'uc1', templateId: 't1' }, status: 201, statusText: 'Created', headers: {} }
    }) satisfies AxiosAdapter
    await expect(claimCouponRequest('t1', 'attempt-1')).resolves.toMatchObject({ id: 'uc1' })
  })
})
