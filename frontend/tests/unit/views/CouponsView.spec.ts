import { createPinia } from 'pinia'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/stores/authStore'
import CouponsView from '@/views/user-center/CouponsView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
describe('CouponsView API', () => {
  it('shows a server-invalidated coupon without a use action', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: { items: [{
      coupon: { id: 'uc1', templateId: 't1', userId: 'u1', status: 'invalidated',
        claimedAt: '2026-12-01T00:00:00Z', usedAt: null, activationVersion: 1 },
      template: { id: 't1', name: '课程券', amount: 2000, startAt: '2026-12-01T00:00:00Z',
        endAt: '2027-01-01T00:00:00Z', courseIds: ['c1'], enabled: false, activationVersion: 1 },
    }], page: 1, pageSize: 20, total: 1 }, status: 200, statusText: 'OK', headers: {} })) satisfies AxiosAdapter
    const pinia = createPinia()
    useAuthStore(pinia).session = { userId: 'u1', role: 'user', signedInAt: '2026-12-01T00:00:00Z' }
    const wrapper = mount(CouponsView, { global: { plugins: [pinia],
      stubs: { RouterLink: { template: '<a><slot /></a>' } } } })
    await flushPromises()
    expect(wrapper.text()).toContain('已失效')
    expect(wrapper.text()).not.toContain('去使用')
    wrapper.unmount()
  })
})
