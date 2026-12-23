import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { listActiveHomePromotions, listFeaturedCourses } from '@/services/homeService'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

describe('homeService', () => {
  it('reads sparse featured courses and the server clock from API responses', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      const data = config.url === '/home/featured'
        ? [{ id: 'c1', title: '课程', type: 'video', originalPrice: 10000, salePrice: 8000, createdAt: '2026-12-01T00:00:00Z' }]
        : { items: [], serverTime: '2026-12-03T00:00:00Z' }
      return { config, data, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    expect((await listFeaturedCourses())[0]).toMatchObject({ id: 'c1', salePrice: 8000 })
    expect(await listActiveHomePromotions()).toEqual({ items: [], serverTime: '2026-12-03T00:00:00Z' })
    expect(paths).toEqual(['/home/featured', '/home/promotions'])
    expect(localStorage.getItem('zhixu.promotions.v1')).toBeNull()
  })
})
