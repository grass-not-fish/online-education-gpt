import type { AxiosAdapter } from 'axios'
import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import PaymentSuccessView from '@/views/user/PaymentSuccessView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })

it('does not reveal an order absent from the current user API response', async () => {
  apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [], total: 0 },
    status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.session = { userId: 'user-other', role: 'user', signedInAt: '' }
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/payment/success', component: PaymentSuccessView },
    { path: '/courses', component: { template: '<div />' } },
  ] })
  await router.push('/payment/success?orderId=another-order')
  await router.isReady()
  const wrapper = mount(PaymentSuccessView, { global: { plugins: [pinia, router] } })
  await flushPromises()
  expect(wrapper.text()).toContain('未找到订单')
  expect(wrapper.text()).not.toContain('开始学习')
})
