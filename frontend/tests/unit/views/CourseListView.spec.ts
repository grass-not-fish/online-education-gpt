import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import CourseListView from '@/views/user/CourseListView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter; vi.useRealTimers() })

describe('CourseListView', () => {
  it('requests the next page and searches on the server', async () => {
    const queries: Array<{ page: number; keyword?: string }> = []
    apiClient.defaults.adapter = (async (config) => {
      const params = config.params as { page: number; keyword?: string }
      queries.push({ page: params.page, ...(params.keyword ? { keyword: params.keyword } : {}) })
      return { config, data: { items: [{ id: `c${params.page}`, title: params.keyword ? '搜索结果' : `课程${params.page}`, type: 'video', coverFileId: null, summary: '简介', instructor: '讲师', originalPrice: 10000, salePrice: 8000, status: 'published', createdAt: '2026-12-01T00:00:00Z' }], page: params.page, pageSize: 12, total: 24 }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/courses', component: CourseListView }, { path: '/courses/:id', component: { template: '<div />' } },
    ] })
    await router.push('/courses')
    const wrapper = mount(CourseListView, { global: { plugins: [createPinia(), router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('课程1')
    await wrapper.get('.catalog-pagination button:last-child').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('课程2')
    await wrapper.get('#course-search').setValue('设计')
    await new Promise((resolve) => setTimeout(resolve, 300))
    await flushPromises()
    expect(wrapper.text()).toContain('搜索结果')
    expect(queries).toEqual([{ page: 1 }, { page: 2 }, { page: 1, keyword: '设计' }])
    wrapper.unmount()
  })
})
