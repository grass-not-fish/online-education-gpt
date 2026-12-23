import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import CourseLearningView from '@/views/user/CourseLearningView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  vi.unstubAllGlobals()
})

const course = {
  id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介',
  instructor: '讲师', originalPrice: 1000, salePrice: 900, status: 'published',
  createdAt: '2026-12-01T00:00:00Z', descriptionHtml: '<p>介绍</p>',
  chapters: [{ id: 'ch1', title: '第一章', order: 1 }, { id: 'ch2', title: '第二章', order: 2 }],
  entitlement: { purchased: true, learningAvailable: true, pendingGroup: false, source: 'order' },
}
const record = {
  id: 'r1', courseId: 'c1', course, visitedChapterIds: ['ch1'],
  lastChapterId: 'ch1', lastVisitedAt: '2026-12-02T00:00:00Z',
  completed: false, progress: { visited: 1, total: 2, percent: 50 },
}
const response = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

const mountLearning = async () => {
  const pinia = createPinia()
  useAuthStore(pinia).session = { userId: 'user1', role: 'user', signedInAt: '2026-12-01T00:00:00Z' }
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/courses/:id/learn', component: CourseLearningView },
    { path: '/courses/:id', component: { template: '<div />' } },
  ] })
  await router.push('/courses/c1/learn')
  const wrapper = mount(CourseLearningView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}

describe('CourseLearningView API', () => {
  it('does not reveal content when server denies learning entitlement', async () => {
    apiClient.defaults.adapter = (async (config) => response(config, {
      ...course, entitlement: { ...course.entitlement, learningAvailable: false },
    })) satisfies AxiosAdapter
    const wrapper = await mountLearning()
    expect(wrapper.text()).toContain('尚未获得课程学习权限')
    expect(wrapper.find('video').exists()).toBe(false)
    wrapper.unmount()
  })

  it('restores the last chapter and releases each protected media URL', async () => {
    const calls: string[] = []
    const revoke = vi.fn()
    let nextUrl = 0
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => `blob:lesson-${++nextUrl}`), revokeObjectURL: revoke })
    apiClient.defaults.adapter = (async (config) => {
      calls.push(`${config.method} ${config.url}`)
      if (config.url === '/courses/c1') return response(config, course)
      if (config.url === '/me/learning') return response(config, { items: [{ ...record, lastChapterId: 'ch2' }], page: 1, pageSize: 20, total: 1 })
      if (config.url?.endsWith('/media')) return response(config, new Blob(['media']))
      if (config.url?.endsWith('/visit')) return response(config, record)
      if (config.url?.endsWith('/ch2')) return response(config, { id: 'ch2', title: '第二章', type: 'video', mediaFileId: 'file2', contentHtml: null })
      return response(config, { id: 'ch1', title: '第一章', type: 'video', mediaFileId: 'file1', contentHtml: null })
    }) satisfies AxiosAdapter
    const wrapper = await mountLearning()
    expect(wrapper.get('video').attributes('src')).toBe('blob:lesson-1')
    expect(wrapper.text()).toContain('第二章')
    expect(calls).toContain('get /courses/c1/chapters/ch2/media')
    await wrapper.get('.learning-sidebar button').trigger('click')
    await flushPromises()
    expect(wrapper.get('video').attributes('src')).toBe('blob:lesson-2')
    expect(revoke).toHaveBeenCalledWith('blob:lesson-1')
    wrapper.unmount()
    expect(revoke).toHaveBeenCalledWith('blob:lesson-2')
  })

  it('shows a forbidden response from the protected chapter endpoint', async () => {
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/courses/c1') return response(config, course)
      if (config.url === '/me/learning') return response(config, { items: [], page: 1, pageSize: 20, total: 0 })
      const errorResponse = { ...response(config, { code: 'LEARNING_FORBIDDEN', message: '尚未获得课程学习权限' }), status: 403 }
      throw new AxiosError('forbidden', 'ERR_BAD_REQUEST', config, undefined, errorResponse)
    }) satisfies AxiosAdapter
    const wrapper = await mountLearning()
    expect(wrapper.get('[role="alert"]').text()).toContain('尚未获得课程学习权限')
    expect(wrapper.find('video').exists()).toBe(false)
    wrapper.unmount()
  })

  it('releases fetched media when recording the visit fails', async () => {
    const revoke = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL: vi.fn(() => 'blob:failed-visit'), revokeObjectURL: revoke })
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/courses/c1') return response(config, course)
      if (config.url === '/me/learning') return response(config, { items: [], page: 1, pageSize: 20, total: 0 })
      if (config.url?.endsWith('/media')) return response(config, new Blob(['media']))
      if (config.url?.endsWith('/visit')) {
        throw new AxiosError('forbidden', 'ERR_BAD_REQUEST', config, undefined,
          { ...response(config, { code: 'LEARNING_FORBIDDEN', message: '尚未获得课程学习权限' }), status: 403 })
      }
      return response(config, { id: 'ch1', title: '第一章', type: 'video', mediaFileId: 'file1', contentHtml: null })
    }) satisfies AxiosAdapter
    const wrapper = await mountLearning()
    expect(wrapper.get('[role="alert"]').text()).toContain('尚未获得课程学习权限')
    expect(revoke).toHaveBeenCalledWith('blob:failed-visit')
    wrapper.unmount()
  })
})
