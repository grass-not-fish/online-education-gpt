import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import CourseDetailView from '@/views/user/CourseDetailView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })
const mountDetail = async (signedIn = false) => {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/courses/:id', component: CourseDetailView }, { path: '/login', component: { template: '<div />' } },
  ] })
  await router.push('/courses/c1')
  const pinia = createPinia()
  if (signedIn) useAuthStore(pinia).session = { userId: 'user1', role: 'user', signedInAt: '2026-12-01T00:00:00Z' }
  const wrapper = mount(CourseDetailView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}

describe('CourseDetailView', () => {
  it('sends one claim while pending and reuses its key after failure', async () => {
    const keys: string[] = []
    let rejectClaim: ((reason: Error) => void) | undefined
    apiClient.defaults.adapter = (async (config) => {
      if (config.url === '/me/coupons') {
        keys.push(String(config.headers.get('Idempotency-Key')))
        if (keys.length === 1) return new Promise((_resolve, reject) => { rejectClaim = reject })
        return { config, data: { id: 'uc1', templateId: 't1' }, headers: {}, status: 201, statusText: 'Created' }
      }
      const data = config.url === '/courses/c1' ? {
        id: 'c1', title: '课程详情', type: 'video', coverFileId: null, summary: '简介', instructor: '讲师',
        originalPrice: 12000, salePrice: 9000, status: 'published', createdAt: '2026-12-01T00:00:00Z',
        descriptionHtml: '<p>介绍</p>', chapters: [], entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null },
      } : config.url === '/me/favorites' ? { items: [], page: 1, pageSize: 20, total: 0 }
        : { items: [{ template: { id: 't1', name: '课程券', amount: 1000 }, claimed: false }], serverTime: '2026-12-01T00:00:00Z' }
      return { config, data, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const wrapper = await mountDetail(true)
    const button = wrapper.get('[data-claim-coupon]')
    await button.trigger('click')
    await button.trigger('click')
    expect(keys).toHaveLength(1)
    expect(button.attributes('disabled')).toBeDefined()
    rejectClaim?.(new Error('网络中断'))
    await flushPromises()
    await button.trigger('click')
    await flushPromises()
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0])
    expect(button.text()).toBe('已领取')
    wrapper.unmount()
  })

  it('shows server favorite state and removes it through DELETE', async () => {
    const calls: string[] = []
    apiClient.defaults.adapter = (async (config) => {
      calls.push(`${config.method} ${config.url}`)
      return { config, data: config.url === '/courses/c1' ? {
        id: 'c1', title: '课程详情', type: 'video', coverFileId: null, summary: '简介', instructor: '讲师',
        originalPrice: 12000, salePrice: 9000, status: 'published', createdAt: '2026-12-01T00:00:00Z',
        descriptionHtml: '<p>课程介绍</p>', chapters: [], entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null },
      } : config.url?.endsWith('/claimable-coupons') ? { items: [], serverTime: '2026-12-01T00:00:00Z' }
        : config.method === 'get' ? { items: [{ id: 'c1', title: '课程详情', type: 'video', coverFileId: null,
        summary: '简介', instructor: '讲师', originalPrice: 12000, salePrice: 9000,
        status: 'published', createdAt: '2026-12-01T00:00:00Z' }], page: 1, pageSize: 20, total: 1 }
        : { favorited: false }, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const wrapper = await mountDetail(true)
    expect(wrapper.get('[data-favorite-action]').text()).toBe('取消收藏')
    await wrapper.get('[data-favorite-action]').trigger('click')
    await flushPromises()
    expect(wrapper.get('[data-favorite-action]').text()).toBe('收藏课程')
    expect(calls).toContain('delete /me/favorites/c1')
    wrapper.unmount()
  })

  it('renders only directory fields from a published course detail', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      id: 'c1', title: '课程详情', type: 'video', coverFileId: null, summary: '简介', instructor: '讲师',
      originalPrice: 12000, salePrice: 9000, status: 'published', createdAt: '2026-12-01T00:00:00Z',
      descriptionHtml: '<p>课程介绍</p>', chapters: [{ id: 'ch1', title: '第一章', order: 1 }],
      entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null },
    }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    const wrapper = await mountDetail()
    expect(wrapper.text()).toContain('课程详情')
    expect(wrapper.text()).toContain('第一章')
    expect(wrapper.text()).toContain('报名后解锁')
    expect(wrapper.find('[data-claim-coupon]').exists()).toBe(false)
    wrapper.unmount()
  })

  it('shows a missing-course state for a 404 response', async () => {
    apiClient.defaults.adapter = (async (config) => {
      const response = { config, data: { code: 'COURSE_NOT_FOUND', message: '课程不存在' }, headers: {}, status: 404, statusText: 'Not Found' }
      throw new AxiosError('missing', 'ERR_BAD_REQUEST', config, undefined, response)
    }) satisfies AxiosAdapter
    const wrapper = await mountDetail()
    expect(wrapper.get('[role="alert"]').text()).toContain('课程不存在')
    wrapper.unmount()
  })
})
