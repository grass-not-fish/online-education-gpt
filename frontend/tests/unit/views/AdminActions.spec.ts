import ElementPlus from 'element-plus'
import { createPinia } from 'pinia'
import { defineComponent } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'

import PromotionAdminPanel from '@/components/course/PromotionAdminPanel.vue'
import { routes } from '@/router/routes'
import CourseWorkspaceView from '@/views/admin/courses/CourseWorkspaceView.vue'
import { apiClient } from '@/api/client'
import QuestionListView from '@/views/admin/exams/QuestionListView.vue'

const mountAt = async (component: object, path: string, routeRecords: Parameters<typeof createRouter>[0]['routes']) => {
  const router = createRouter({ history: createMemoryHistory(), routes: routeRecords })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [createPinia(), router, ElementPlus] },
  })
  await flushPromises()
  return wrapper
}

describe('admin cross-domain actions', () => {
  beforeEach(() => {
  })

  afterEach(() => {
    vi.useRealTimers()
    apiClient.defaults.adapter = originalAdapter
  })

  const originalAdapter = apiClient.defaults.adapter

  it('disables edit and cancel actions while a promotion is active', async () => {
    apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: config.url === '/admin/promotions' ? { items: [{ id: 'p1', courseId: 'c1', type: 'group-buy',
        price: 100, version: 1, state: 'published', createdAt: '',
        startAt: '2026-11-01T00:00:00Z', endAt: '2026-12-01T00:00:00Z',
        groupBuyRule: { targetSize: 2 } }] } : { items: [], total: 0 } })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-17T04:00:00.000Z'))
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/admin/group-buys', component: PromotionAdminPanel },
      { path: '/admin/group-buys/:id/edit', component: { template: '<div />' } },
    ] })
    await router.push('/admin/group-buys')
    await router.isReady()
    const wrapper = mount(PromotionAdminPanel, {
      props: { type: 'group-buy' },
      global: { plugins: [router, ElementPlus] },
    })
    await flushPromises()

    const actions = wrapper.findAll('.row-actions button')
    expect(actions).toHaveLength(2)
    expect(actions.every((button) => button.attributes('disabled') !== undefined)).toBe(true)
  })

  it('keeps course downlisting available during an active promotion', async () => {
    apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: { id: 'course-typescript', type: 'video', title: '课程', coverFileId: null,
        summary: '简介', descriptionHtml: '<p>说明</p>', instructor: '讲师', originalPrice: 1000,
        salePrice: 800, status: 'published', createdAt: '', typeLocked: true, version: 2, chapters: [] } })
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-17T04:00:00.000Z'))
    const wrapper = await mountAt(
      CourseWorkspaceView,
      '/admin/courses/course-typescript?step=chapters',
      [
        {
          path: '/admin/courses/:id',
          name: 'admin-course-detail',
          component: CourseWorkspaceView,
        },
      ],
    )

    const downlist = wrapper.findAll('button').find((button) => button.text() === '下架课程')
    expect(downlist).toBeDefined()
    expect(downlist?.attributes('disabled')).toBeUndefined()
  })

  it('gives an empty table a relevant create action', async () => {
    apiClient.defaults.adapter = async (config) => ({ config, status: 200, statusText: 'OK', headers: {}, data: [] })
    const wrapper = await mountAt(QuestionListView, '/admin/questions', [
      { path: '/admin/questions', component: QuestionListView },
      { path: '/admin/questions/create', component: { template: '<div />' } },
    ])

    const emptyState = wrapper.get('[data-empty-state]')
    expect(emptyState.text()).toContain('题库还是空的')
    expect(emptyState.get('a').attributes('href')).toBe('/admin/questions/create')
  })
})

describe('admin direct routes', () => {
  const directPaths = [
    '/admin',
    '/admin/courses',
    '/admin/courses/create',
    '/admin/courses/course-typescript',
    '/admin/group-buys',
    '/admin/seckills',
    '/admin/questions',
    '/admin/questions/create',
    '/admin/exams',
    '/admin/exams/create',
    '/admin/exams/missing-exam',
    '/admin/blocked-words',
    '/admin/coupons',
    '/admin/coupons/create',
    '/admin/coupons/coupon-welcome/edit',
  ]

  it.each(directPaths)('loads %s without a placeholder', async (path) => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push(path)
    await router.isReady()
    const host = defineComponent({ components: { RouterView }, template: '<RouterView />' })
    const wrapper = mount(host, {
      global: { plugins: [createPinia(), router, ElementPlus] },
    })
    await flushPromises()

    expect(router.currentRoute.value.matched.length).toBeGreaterThan(1)
    expect(wrapper.find('.placeholder-page').exists()).toBe(false)
  })

  it('does not register standalone promotion form routes', () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    expect(router.hasRoute('admin-group-buy-edit')).toBe(false)
    expect(router.hasRoute('admin-seckill-edit')).toBe(false)
    expect(router.hasRoute('admin-group-buy-create')).toBe(false)
    expect(router.hasRoute('admin-seckill-create')).toBe(false)
  })
})
