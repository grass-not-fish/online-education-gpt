import { flushPromises, mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { AxiosError, type AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import GroupBuyDetailView from '@/views/user/GroupBuyDetailView.vue'
import SeckillDetailView from '@/views/user/SeckillDetailView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

const mountDetail = async (type: 'group-buy' | 'seckill') => {
  const component = type === 'group-buy' ? GroupBuyDetailView : SeckillDetailView
  const base = type === 'group-buy' ? '/group-buys' : '/seckills'
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: `${base}/:id`, component }, { path: base, component: { template: '<div />' } },
    { path: '/login', component: { template: '<div />' } },
  ] })
  await router.push(`${base}/p1`)
  const wrapper = mount(component, { global: { plugins: [createPinia(), router] } })
  await flushPromises()
  return wrapper
}

describe('public promotion details', () => {
  it('shows server group counts without requiring a local member list', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      id: 'p1', courseId: 'c1', type: 'group-buy', title: '双人拼团', price: 5000,
      startAt: '2026-12-01T00:00:00Z', endAt: '2026-12-04T00:00:00Z', lifecycle: 'active',
      groupBuyRule: { targetSize: 2 }, groups: [{ id: 'g1', memberCount: 1, status: 'forming', remainingSlots: 1, expiresAt: '2026-12-04T00:00:00Z' }],
      serverTime: '2026-12-03T00:00:00Z',
    }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    const wrapper = await mountDetail('group-buy')
    expect(wrapper.text()).toContain('双人拼团')
    expect(wrapper.text()).toContain('1 / 2 人')
    expect(wrapper.text()).toContain('还差 1 人')
    wrapper.unmount()
  })

  it('shows server stock on the seckill detail', async () => {
    apiClient.defaults.adapter = (async (config) => ({ config, data: {
      id: 'p1', courseId: 'c1', type: 'seckill', title: '限时秒杀', price: 3000,
      startAt: '2026-12-01T00:00:00Z', endAt: '2026-12-04T00:00:00Z', lifecycle: 'active',
      seckillRule: { totalStock: 20, remainingStock: 3 }, serverTime: '2026-12-03T00:00:00Z',
    }, headers: {}, status: 200, statusText: 'OK' })) satisfies AxiosAdapter
    const wrapper = await mountDetail('seckill')
    expect(wrapper.text()).toContain('限时秒杀')
    expect(wrapper.get('.seckill-board__numbers').text()).toContain('3/ 20')
    wrapper.unmount()
  })

  it('shows an error when the requested group buy is absent', async () => {
    apiClient.defaults.adapter = (async (config) => {
      const response = { config, data: { code: 'PROMOTION_NOT_FOUND', message: '活动不存在' }, headers: {}, status: 404, statusText: 'Not Found' }
      throw new AxiosError('missing', 'ERR_BAD_REQUEST', config, undefined, response)
    }) satisfies AxiosAdapter
    const wrapper = await mountDetail('group-buy')
    expect(wrapper.get('.detail-state.is-error').text()).toContain('活动不存在')
    wrapper.unmount()
  })
})
