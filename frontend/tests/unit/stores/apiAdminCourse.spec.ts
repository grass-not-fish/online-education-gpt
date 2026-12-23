import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { useCourseStore } from '@/stores/courseStore'

const original = apiClient.defaults.adapter
beforeEach(() => setActivePinia(createPinia()))
afterEach(() => { apiClient.defaults.adapter = original })
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })
const dto = { id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介',
  descriptionHtml: '<p>课程</p>', instructor: '讲师', originalPrice: 1000, salePrice: 800,
  status: 'draft', createdAt: '', updatedAt: '', typeLocked: false, version: 2, chapters: [] }

it('creates a draft once and sends its version on the next write', async () => {
  const calls: Array<{ url: string; match?: string }> = []
  apiClient.defaults.adapter = (async (config) => {
    calls.push({ url: config.url ?? '', match: String(config.headers.get('If-Match') ?? '') })
    if (config.url === '/admin/courses' && config.method === 'post') return ok(config, dto)
    if (config.url === '/admin/courses/c1/publish') return ok(config, { ...dto, version: 3, status: 'published' })
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const store = useCourseStore()
  const created = await store.create({ type: 'video', title: '课程', cover: '', summary: '简介',
    description: '<p>课程</p>', instructor: '讲师', originalPrice: 1000, salePrice: 800 })
  expect(created.status).toBe('draft')
  await store.changeStatus(created.id, 'published')
  expect(calls).toEqual([{ url: '/admin/courses', match: '' },
    { url: '/admin/courses/c1/publish', match: '2' }])
  expect(store.currentCourse?.version).toBe(3)
})

it('blocks a duplicate create and reuses its key after a timeout', async () => {
  const keys: string[] = []
  let rejectFirst: ((error: Error) => void) | undefined
  apiClient.defaults.adapter = (async (config) => {
    keys.push(String(config.headers.get('Idempotency-Key')))
    if (keys.length === 1) return new Promise((_resolve, reject) => { rejectFirst = reject })
    return ok(config, dto)
  }) satisfies AxiosAdapter
  const store = useCourseStore()
  const input = { type: 'video' as const, title: '课程', cover: '', summary: '简介',
    description: '<p>课程</p>', instructor: '讲师', originalPrice: 1000, salePrice: 800 }
  const first = store.create(input)
  await expect(store.create(input)).rejects.toThrow('正在创建课程')
  expect(keys).toHaveLength(1)
  rejectFirst?.(new Error('timeout'))
  await expect(first).rejects.toThrow()
  await store.create(input)
  expect(keys[1]).toBe(keys[0])
})

it('sends chapter media ID with If-Match and updates the version', async () => {
  let body: Record<string, unknown> = {}
  let match = ''
  apiClient.defaults.adapter = (async (config) => {
    if (config.url === '/admin/courses/c1/chapters') {
      body = JSON.parse(config.data as string) as Record<string, unknown>
      match = String(config.headers.get('If-Match'))
      return ok(config, { ...dto, version: 3, typeLocked: true, chapters: [
        { id: 'ch1', title: '第一章', order: 1, type: 'video', mediaFileId: 'file-1', contentHtml: null },
      ] })
    }
    throw new Error(`Unexpected ${config.url}`)
  }) satisfies AxiosAdapter
  const store = useCourseStore()
  store.replaceCourse({ ...dto, cover: '', description: '', enrollmentCount: 0, chapters: [] } as never)
  await store.appendChapter('c1', { type: 'video', title: '第一章', source: 'file-1' })
  expect(body).toMatchObject({ title: '第一章', type: 'video', mediaFileId: 'file-1' })
  expect(match).toBe('2')
  expect(store.currentCourse?.version).toBe(3)
})

it('sends only editable fields for a downlisted course', async () => {
  let body: Record<string, unknown> = {}
  apiClient.defaults.adapter = (async (config) => {
    body = JSON.parse(config.data as string) as Record<string, unknown>
    return ok(config, { ...dto, status: 'downlisted', version: 3 })
  }) satisfies AxiosAdapter
  const store = useCourseStore()
  store.replaceCourse({ ...dto, status: 'downlisted', cover: '', description: '',
    enrollmentCount: 0, chapters: [] } as never)
  await store.update('c1', { type: 'video', title: '课程', cover: '', summary: '新简介',
    description: '<p>课程</p>', instructor: '新讲师', originalPrice: 1000, salePrice: 800 })
  expect(body).toMatchObject({ summary: '新简介', instructor: '新讲师' })
  expect(body).not.toHaveProperty('title')
  expect(body).not.toHaveProperty('salePrice')
  expect(body).not.toHaveProperty('type')
})
