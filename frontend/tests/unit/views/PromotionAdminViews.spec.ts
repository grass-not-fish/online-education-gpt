import { DOMWrapper, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ElDatePicker } from 'element-plus'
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
    attachTo: document.body,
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
    document.body.innerHTML = ''
  })

  it.each(['group-buy', 'seckill'] as const)('opens a fresh %s creation drawer on the list page', async (type) => {
    const wrapper = await mountPanel('list', type)

    expect(wrapper.find('form').exists()).toBe(false)
    await wrapper.get('[data-create-promotion]').trigger('click')
    await flushPromises()
    expect(document.querySelector('.el-drawer.rtl')).not.toBeNull()
    expect(wrapper.find('.table-shell').exists()).toBe(true)
    const drawer = new DOMWrapper(document.querySelector('.el-drawer') as Element)
    await drawer.get('input[placeholder="例如 129.00"]').setValue('99')
    await drawer.get('[data-close-promotion]').trigger('click')
    await wrapper.get('[data-create-promotion]').trigger('click')
    await flushPromises()
    expect((new DOMWrapper(document.querySelector('.el-drawer') as Element).get('input[placeholder="例如 129.00"]').element as HTMLInputElement).value).toBe('')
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

  it('opens the clocks at the current time and one day after the selected start', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-23T08:40:30Z'))
    const wrapper = await mountPanel('form')
    const [start, end] = wrapper.findAllComponents(ElDatePicker)

    expect(start!.props('defaultTime')).toBeInstanceOf(Date)
    expect((start!.props('defaultTime') as Date).getHours()).toBe(16)
    expect((start!.props('defaultTime') as Date).getMinutes()).toBe(41)
    start!.vm.$emit('update:modelValue', '2026-12-25T09:15')
    await nextTick()
    start!.vm.$emit('update:modelValue', '2026-12-25T09:15')
    await nextTick()
    expect((end!.props('defaultTime') as Date).getDate()).toBe(26)
    expect((end!.props('defaultTime') as Date).getHours()).toBe(9)
    expect((end!.props('defaultTime') as Date).getMinutes()).toBe(15)
  })

  it('uses the current time for today and midnight for another selected date', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-23T08:40:30Z'))
    const wrapper = await mountPanel('form')
    const start = wrapper.findAllComponents(ElDatePicker)[0]!

    start.vm.$emit('update:modelValue', '2026-12-23T00:00')
    await nextTick()
    expect(start.props('modelValue')).toBe('2026-12-23T16:41')

    start.vm.$emit('update:modelValue', '2026-12-25T16:41')
    await nextTick()
    expect(start.props('modelValue')).toBe('2026-12-25T00:00')

    start.vm.$emit('update:modelValue', '2026-12-25T09:15')
    await nextTick()
    expect(start.props('modelValue')).toBe('2026-12-25T09:15')
  })

  it('shows only the activity name and keeps its time range together', async () => {
    const wrapper = await mountPanel('list', 'seckill')
    expect(wrapper.get('tbody tr td').text()).toBe('秒杀')
    expect(wrapper.get('.promotion-time').text()).toBe('2026-12-02 08:00 至 2026-12-03 08:00')
    expect(wrapper.get('.promotion-time').find('small').exists()).toBe(false)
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
