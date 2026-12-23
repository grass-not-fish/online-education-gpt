import type { AxiosAdapter } from 'axios'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import CouponListAdminView from '@/views/admin/coupons/CouponListAdminView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const coupon = { id: 'cp1', name: '学习券', amount: 100, startAt: '2027-01-01T00:00:00Z',
  endAt: '2027-02-01T00:00:00Z', courseIds: ['c1'], totalQuantity: 10, perUserLimit: 1,
  enabled: true, version: 3 }

it('shows server coupon and sends its version when disabling', async () => {
  const calls: Array<{ url?: string; match: unknown }> = []
  apiClient.defaults.adapter = (async (config) => {
    calls.push({ url: config.url, match: config.headers.get('If-Match') })
    const data = config.url === '/admin/coupon-templates' ? [coupon]
      : config.url === '/admin/courses' ? { items: [{ id: 'c1', title: '课程', status: 'published',
        type: 'video', coverFileId: null, summary: '', instructor: '', originalPrice: 200,
        salePrice: 100, version: 1, createdAt: '', chaptersCount: 0 }], total: 1 }
        : { ...coupon, enabled: false, version: 4 }
    return { config, data, status: 200, statusText: 'OK', headers: {} }
  }) satisfies AxiosAdapter
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/admin/coupons', component: CouponListAdminView },
    { path: '/admin/coupons/create', component: { template: '<div />' } },
  ] })
  await router.push('/admin/coupons')
  await router.isReady()
  const wrapper = mount(CouponListAdminView, { global: { plugins: [router] } })
  await flushPromises()
  expect(wrapper.text()).toContain('课程')
  await wrapper.get('[data-disable-coupon]').trigger('click')
  await wrapper.get('[data-confirm-action]').trigger('click')
  await flushPromises()
  expect(calls.some((call) => call.url === '/admin/coupon-templates/cp1/disable' && call.match === '3')).toBe(true)
  wrapper.unmount()
})
