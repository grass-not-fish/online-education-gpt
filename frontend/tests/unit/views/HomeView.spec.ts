import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { AxiosAdapter } from 'axios'

import { apiClient } from '@/api/client'
import HomeView from '@/views/user/HomeView.vue'

const originalAdapter = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = originalAdapter })

describe('HomeView', () => {
  it('hides the featured course section when no courses are published', async () => {
    apiClient.defaults.adapter = (async (config) => ({
      config,
      data: config.url === '/home/featured' ? [] : { items: [], serverTime: '2026-12-03T00:00:00Z' },
      headers: {},
      status: 200,
      statusText: 'OK',
    })) satisfies AxiosAdapter
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/', component: HomeView },
      { path: '/courses', component: { template: '<div />' } },
      { path: '/group-buys', component: { template: '<div />' } },
    ] })
    await router.push('/')
    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    await flushPromises()

    expect(wrapper.find('.home-courses').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('从一门值得学完的课开始')
    wrapper.unmount()
  })

  it('shows sparse featured courses and the current promotion from API responses', async () => {
    apiClient.defaults.adapter = (async (config) => {
      const data = config.url === '/home/featured'
        ? [{ id: 'c1', title: '精选课程', type: 'video', originalPrice: 12000, salePrice: 8000, createdAt: '2026-12-01T00:00:00Z' }]
        : { items: [{ id: 'p1', type: 'seckill', lifecycle: 'active', price: 5000, startAt: '2026-12-01T00:00:00Z', endAt: '2026-12-04T00:00:00Z' }], serverTime: '2026-12-03T00:00:00Z' }
      return { config, data, headers: {}, status: 200, statusText: 'OK' }
    }) satisfies AxiosAdapter
    const router = createRouter({ history: createMemoryHistory(), routes: [
      { path: '/', component: HomeView }, { path: '/courses/:id', component: { template: '<div />' } },
      { path: '/courses', component: { template: '<div />' } }, { path: '/seckills', component: { template: '<div />' } },
      { path: '/group-buys', component: { template: '<div />' } },
    ] })
    await router.push('/')
    const wrapper = mount(HomeView, { global: { plugins: [router] } })
    await flushPromises()
    expect(wrapper.text()).toContain('精选课程')
    expect(wrapper.text()).toContain('限时秒杀')
    expect(wrapper.get('.home-promotion > a').attributes('href')).toBe('/seckills')
    expect(localStorage.getItem('zhixu.courses.v1')).toBeNull()
    wrapper.unmount()
  })
})
