import { afterEach, describe, expect, it } from 'vitest'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { getChapter, getLearningRecord, listLearningRecords, visitChapter } from '@/services/learningService'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

const record = {
  id: 'r1', courseId: 'c1', course: { id: 'c1', title: '课程', type: 'video', coverFileId: null,
    summary: '简介', instructor: '讲师', originalPrice: 1000, salePrice: 900,
    status: 'published', createdAt: '2026-12-01T00:00:00Z' },
  visitedChapterIds: ['ch1'], lastChapterId: 'ch1', lastVisitedAt: '2026-12-02T00:00:00Z',
  completed: false, progress: { visited: 1, total: 2, percent: 50 },
}

describe('learningService API', () => {
  it('rejects chapter content for a learner without entitlement', async () => {
    apiClient.defaults.adapter = (async (config) => {
      const response = { config, data: { code: 'LEARNING_FORBIDDEN', message: '尚未获得课程学习权限' },
        status: 403, statusText: 'Forbidden', headers: {} }
      throw new AxiosError('forbidden', 'ERR_BAD_REQUEST', config, undefined, response)
    }) satisfies AxiosAdapter
    await expect(getChapter('c1', 'ch1')).rejects.toMatchObject({ status: 403, code: 'LEARNING_FORBIDDEN' })
  })

  it('reads entitled content and persists visits through the server', async () => {
    const paths: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      paths.push(`${config.method} ${config.url}`)
      return { config, data: config.method === 'post' ? record :
        { id: 'ch1', title: '第一章', type: 'article', contentHtml: '<p>正文</p>', mediaFileId: null },
        status: 200, statusText: 'OK', headers: {} }
    }) satisfies AxiosAdapter
    await expect(getChapter('c1', 'ch1')).resolves.toMatchObject({ content: '<p>正文</p>' })
    await expect(visitChapter('user1', 'c1', 'ch1')).resolves.toMatchObject({ progress: { percent: 50 } })
    expect(paths).toEqual(['get /courses/c1/chapters/ch1', 'post /me/learning/c1/chapters/ch1/visit'])
  })

  it('restores the last visited chapter from a paged server record', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      items: [record], page: 1, pageSize: 20, total: 1,
    }, status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    await expect(getLearningRecord('user1', 'c1')).resolves.toMatchObject({ lastChapterId: 'ch1' })
    await expect(listLearningRecords('user1')).resolves.toMatchObject([{ courseId: 'c1' }])
  })
})
