import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import GroupBuyListView from '@/views/user/GroupBuyListView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

describe('public promotion views', () => {
  it('renders server-supplied group buys without reading local promotion storage', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      items: [{ id: 'p1', courseId: 'c1', type: 'group-buy', title: '双人拼团', price: 5000, startAt: '2026-12-01T00:00:00Z', endAt: '2026-12-04T00:00:00Z', lifecycle: 'active', groupBuyRule: { targetSize: 2 } }],
      serverTime: '2026-12-03T00:00:00Z',
    }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/group-buys', component: GroupBuyListView },
      { path: '/group-buys/:id', component: { template: '<div />' } },
    ] })
    await router.push('/group-buys')
    const wrapper = mount(GroupBuyListView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('双人拼团')
    expect(wrapper.get('.promotion-card').attributes('href')).toBe('/group-buys/p1')
    expect(localStorage.getItem('zhixu.promotions.v1')).toBeNull()
    wrapper.unmount()
  })
})
