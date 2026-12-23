import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import PromotionAdminPanel from '@/components/course/PromotionAdminPanel.vue'
import type { AxiosAdapter } from 'axios'
import { apiClient } from '@/api/client'

const original = apiClient.defaults.adapter

const mountPanel = async (
  page: 'list' | 'form',
  type: 'group-buy' | 'seckill' = 'group-buy',
) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin/group-buys', component: { template: '<div />' } },
      { path: '/admin/group-buys/create', component: { template: '<div />' } },
      { path: '/admin/seckills', component: { template: '<div />' } },
      { path: '/admin/seckills/create', component: { template: '<div />' } },
    ],
  })
  await router.push(type === 'group-buy' ? '/admin/group-buys' : '/admin/seckills')
  await router.isReady()
  const wrapper = mount(PromotionAdminPanel, {
    props: { type, page },
    global: { plugins: [router], stubs: { RouterLink: RouterLinkStub } },
  })
  await flushPromises()
  return wrapper
}

describe('promotion admin views', () => {
  beforeEach(() => {
    apiClient.defaults.adapter = (async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: config.url === '/admin/promotions' ? { items: [{ id: 'p1', type: 'seckill', courseId: 'c1',
        title: '秒杀', price: 100, version: 1, state: 'published', createdAt: '',
        startAt: '2026-12-02T00:00:00Z', endAt: '2026-12-03T00:00:00Z',
        seckillRule: { totalStock: 2, remainingStock: 2 } }], serverTime: '' }
        : { items: [{ id: 'c1', status: 'published', title: '课程', type: 'video', coverFileId: null,
          summary: '', instructor: '', originalPrice: 200, salePrice: 100, createdAt: '', version: 1,
          chaptersCount: 0 }], total: 1 },
    })) satisfies AxiosAdapter
  })

  afterEach(() => {
    vi.useRealTimers()
    apiClient.defaults.adapter = original
  })

  it('keeps creation off the list page and links to a dedicated page', async () => {
    const wrapper = await mountPanel('list')

    expect(wrapper.find('form').exists()).toBe(false)
    const createLink = wrapper.getComponent(RouterLinkStub)
    expect(createLink.text()).toContain('创建拼团活动')
    expect(createLink.props('to')).toBe('/admin/group-buys/create')
  })

  it('shows the requested placeholder on both activity time controls', async () => {
    const wrapper = await mountPanel('form')
    const timeInputs = wrapper.findAll('input[placeholder="请选择时间"]')

    expect(timeInputs).toHaveLength(2)
    expect(timeInputs.map((input) => input.attributes('placeholder'))).toEqual([
      '请选择时间',
      '请选择时间',
    ])
    const clockIcons = wrapper.findAll(
      '.el-input__prefix svg[width="14"][height="14"]',
    )
    expect(clockIcons).toHaveLength(2)
    expect(wrapper.get('input[type="number"]').attributes('placeholder')).toBe('例如：2')

    const seckill = await mountPanel('form', 'seckill')
    expect(seckill.get('input[type="number"]').attributes('placeholder')).toBe('例如：20')
  })

  it('updates lifecycle text and edit availability when time crosses the start boundary', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T23:59:59.000Z'))
    const wrapper = await mountPanel('list', 'seckill')

    expect(wrapper.get('.status').text()).toBe('未开始')
    expect(wrapper.get('[data-edit-promotion]').attributes('disabled')).toBeUndefined()

    await vi.advanceTimersByTimeAsync(1000)
    await nextTick()

    expect(wrapper.get('.status').text()).toBe('进行中')
    expect(wrapper.get('[data-edit-promotion]').attributes('disabled')).toBeDefined()
  })
})
