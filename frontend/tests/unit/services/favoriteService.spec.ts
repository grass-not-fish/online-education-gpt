import { afterEach, describe, expect, it } from 'vitest'
import { type AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { isCourseFavorite, listFavoriteCourses, toggleCourseFavorite } from '@/services/favoriteService'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

const course = { id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介',
  instructor: '讲师', originalPrice: 1000, salePrice: 900, status: 'published',
  createdAt: '2026-12-01T00:00:00Z' }

describe('favoriteService API', () => {
  it('gets favorite state from the server and writes explicit PUT and DELETE', async () => {
    const methods: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      methods.push(`${config.method} ${config.url}`)
      return { config, data: config.method === 'get' ? { items: [course], page: 1, pageSize: 20, total: 1 }
        : { favorited: config.method === 'put' }, status: 200, statusText: 'OK', headers: {} }
    }) satisfies AxiosAdapter
    await expect(isCourseFavorite('user1', 'c1')).resolves.toBe(true)
    await expect(toggleCourseFavorite('user1', 'c1', false)).resolves.toBe(true)
    await expect(toggleCourseFavorite('user1', 'c1', true)).resolves.toBe(false)
    await expect(listFavoriteCourses('user1')).resolves.toMatchObject([{ id: 'c1' }])
    expect(methods).toEqual(['get /me/favorites', 'put /me/favorites/c1',
      'delete /me/favorites/c1', 'get /me/favorites'])
  })
})
