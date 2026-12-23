import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import CheckoutView from '@/views/user/CheckoutView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const mountCheckout = async (payableAmount: number) => {
  apiClient.defaults.adapter = (async (config) => {
    if (config.url === '/courses/c1') return { config, data: {
      id: 'c1', title: '课程', type: 'video', coverFileId: null, summary: '简介',
      instructor: '讲师', originalPrice: 1000, salePrice: 800, status: 'published',
      createdAt: '2026-12-01T00:00:00Z', descriptionHtml: '<p>介绍</p>', chapters: [],
      entitlement: { purchased: false, learningAvailable: false, pendingGroup: false, source: null },
    }, status: 200, statusText: 'OK', headers: {} }
    if (config.url === '/orders/usable-coupons') return { config, data: { items: [], serverTime: '' },
      status: 200, statusText: 'OK', headers: {} }
    return { config, data: { id: 'q1', courseId: 'c1', originalPrice: 1000,
      currentPrice: 800, discountAmount: 800 - payableAmount, payableAmount,
      expiresAt: '2099-01-01T00:00:00Z' }, status: 201, statusText: 'Created', headers: {} }
  }) satisfies AxiosAdapter
  const pinia = createPinia()
  useAuthStore(pinia).session = { userId: 'u1', role: 'user', signedInAt: '2026-12-01T00:00:00Z' }
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/checkout/:courseId', component: CheckoutView },
    { path: '/payment/success', component: { template: '<div />' } },
  ] })
  await router.push('/checkout/c1')
  const wrapper = mount(CheckoutView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  return wrapper
}
describe('CheckoutView API', () => {
  it('labels a zero-price server quote as confirmation', async () => {
    const wrapper = await mountCheckout(0)
    expect(wrapper.get('[data-submit-order]').text()).toBe('确认报名')
    expect(wrapper.get('[data-paid-amount]').text()).toBe('¥0.00')
    wrapper.unmount()
  })
  it('labels a payable server quote as simulated payment', async () => {
    const wrapper = await mountCheckout(800)
    expect(wrapper.get('[data-submit-order]').text()).toBe('确认支付')
    wrapper.unmount()
  })
})
