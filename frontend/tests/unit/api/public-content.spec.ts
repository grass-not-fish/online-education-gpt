import { afterEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient, ApiError } from '@/api/client'
import { getPublicCourse, listPublicCourses } from '@/api/courses'
import { listHomePromotions, listPublicPromotions } from '@/api/promotions'
import { listFeaturedCourses } from '@/services/homeService'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

describe('public content API', () => {
  it('requests the selected course page and keyword from the server', async () => {
    const requests: Array<{ url: string | undefined; params: unknown }> = []
    apiClient.defaults.adapter = (async (config) => {
      requests.push({ url: config.url, params: config.params })
      return { config, data: { items: [{ id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介', instructor: '讲师', originalPrice: 12000, salePrice: 9000, status: 'published', createdAt: '2026-12-01T00:00:00Z' }], page: 2, pageSize: 1, total: 3 }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const page = await listPublicCourses({ page: 2, pageSize: 1, keyword: '  课程  ' })
    expect(requests).toEqual([{ url: '/courses', params: { page: 2, pageSize: 1, keyword: '课程' } }])
    expect(page).toMatchObject({ page: 2, pageSize: 1, total: 3, items: [{ id: 'c1', cover: '', salePrice: 9000 }] })
    expect(page.items[0]).not.toHaveProperty('chapters')
  })

  it('keeps an empty server page empty', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [], page: 1, pageSize: 20, total: 0 }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    expect(await listPublicCourses({ page: 1, pageSize: 20 })).toEqual({ items: [], page: 1, pageSize: 20, total: 0 })
  })

  it('maps a detail directory and propagates a typed 404', async () => {
    let missing = false
    apiClient.defaults.adapter = (async (config) => {
      if (missing) {
        const response = { config, data: { code: 'COURSE_NOT_FOUND', message: '课程不存在' }, headers: {}, status: 404, statusText: 'Not Found' }
        throw new AxiosError('missing', 'ERR_BAD_REQUEST', config, undefined, response)
      }
      return { config, data: { id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介', instructor: '讲师', originalPrice: 12000, salePrice: 9000, status: 'published', createdAt: '2026-12-01T00:00:00Z', descriptionHtml: '<p>内容</p>', chapters: [{ id: 'ch1', title: '第一章', order: 1 }], entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null } }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    expect(await getPublicCourse('c1')).toMatchObject({ chapters: [{ id: 'ch1', title: '第一章', order: 1 }], entitlement: { learningAvailable: false } })
    missing = true
    await expect(getPublicCourse('missing')).rejects.toMatchObject({ code: 'COURSE_NOT_FOUND', status: 404 } satisfies Partial<ApiError>)
  })

  it('uses the sparse featured course DTO without inventing fields', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: [{ id: 'c1', title: '精选', type: 'article', originalPrice: 12000, salePrice: 8000, createdAt: '2026-12-01T00:00:00Z' }], headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    const courses = await listFeaturedCourses()
    expect(courses[0]).toMatchObject({ title: '精选', salePrice: 8000 })
    expect(courses[0]).not.toHaveProperty('chapters')
    expect(courses[0]).not.toHaveProperty('summary')
  })

  it('preserves promotion serverTime and reads typed public lists', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(config.url ?? '')
      return { config, data: { items: [{ id: 'p1', courseId: 'c1', type: 'group-buy', title: '拼团', price: 5000, startAt: '2026-12-01T00:00:00Z', endAt: '2026-12-04T00:00:00Z', lifecycle: 'active', groupBuyRule: { targetSize: 2 } }], serverTime: '2026-12-03T00:00:00Z' }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    expect((await listHomePromotions()).serverTime).toBe('2026-12-03T00:00:00Z')
    expect((await listPublicPromotions('group-buy')).items[0]).toMatchObject({ targetSize: 2, price: 5000 })
    expect(paths).toEqual(['/home/promotions', '/group-buys'])
  })
})
