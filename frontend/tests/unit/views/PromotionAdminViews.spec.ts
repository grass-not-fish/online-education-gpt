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
      { path: '/admin/seckills', component: { template: '<div />' } },
    ],
  })
  await router.push(type === 'group-buy' ? '/admin/group-buys' : '/admin/seckills')
  await router.isReady()
  const wrapper = mount(PromotionAdminPanel, {
    attachTo: document.body,
    props: { type },
    global: { plugins: [router], stubs: { RouterLink: RouterLinkStub } },
  })
  await flushPromises()
  if (page === 'form') {
    await wrapper.get('[data-create-promotion]').trigger('click')
    await flushPromises()
  }
  return wrapper
}

const drawerForm = () => new DOMWrapper(Array.from(document.querySelectorAll('.el-drawer')).at(-1) as Element)

describe('promotion admin views', () => {
  beforeEach(() => {
    apiClient.defaults.adapter = (async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: config.url === '/admin/promotions' ? { items: [{ id: 'p1', type: 'seckill', courseId: 'c1',
        title: '跨年限时专场', price: 100, version: 1, state: 'published', createdAt: '',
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

  it.each(['group-buy', 'seckill'] as const)('edits %s in a prefilled drawer without leaving the list', async (type) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'))
    let activityTitle = '原活动名称'
    let patchBody: Record<string, unknown> | undefined
    apiClient.defaults.adapter = (async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: config.url === '/admin/promotions/p1' && config.method === 'patch'
        ? (() => {
            patchBody = JSON.parse(config.data as string) as Record<string, unknown>
            activityTitle = String(patchBody.title)
            return { id: 'p1', courseId: 'c1', type, title: activityTitle, price: 9900, version: 2,
              startAt: '2026-12-02T00:00:00Z', endAt: '2026-12-03T00:00:00Z',
              groupBuyRule: { targetSize: 2 }, seckillRule: { totalStock: 20, remainingStock: 20 } }
          })()
        : config.url === '/admin/promotions' ? { items: [{ id: 'p1', courseId: 'c1', type,
          title: activityTitle, price: 9900, version: patchBody ? 2 : 1, state: 'published', createdAt: '',
          startAt: '2026-12-02T00:00:00Z', endAt: '2026-12-03T00:00:00Z',
          groupBuyRule: { targetSize: 2 }, seckillRule: { totalStock: 20, remainingStock: 20 } }], serverTime: '' }
          : { items: [{ id: 'c1', status: 'published', title: '课程名称', type: 'video', coverFileId: null,
            summary: '', instructor: '', originalPrice: 20000, salePrice: 10000, createdAt: '', version: 1,
            chaptersCount: 0 }], total: 1 },
    })) satisfies AxiosAdapter

    const wrapper = await mountPanel('list', type)
    await wrapper.get('[data-edit-promotion]').trigger('click')
    await flushPromises()
    const drawer = new DOMWrapper(document.querySelector('.el-drawer') as Element)
    expect(drawer.text()).toContain(`编辑${type === 'group-buy' ? '拼团' : '秒杀'}活动`)
    expect((drawer.get('input[placeholder="请输入活动名称"]').element as HTMLInputElement).value).toBe('原活动名称')
    expect((drawer.get('select').element as HTMLSelectElement).disabled).toBe(true)
    expect((drawer.get('input[placeholder="例如 129.00"]').element as HTMLInputElement).value).toBe('99.00')
    expect(wrapper.find('.table-shell').exists()).toBe(true)

    await drawer.get('input[placeholder="请输入活动名称"]').setValue('新版活动名称')
    await drawer.get('form').trigger('submit')
    await flushPromises()
    expect(patchBody).toMatchObject({ title: '新版活动名称', courseId: 'c1', type, version: 1 })
    expect(wrapper.get('tbody tr td').text()).toBe('新版活动名称')
  })

  it('shows the requested placeholder on both activity time controls', async () => {
    await mountPanel('form')
    expect(drawerForm().get('input[placeholder="请输入活动名称"]').attributes('required')).toBeDefined()
    const timeInputs = drawerForm().findAll('input[placeholder="请选择时间"]')

    expect(timeInputs).toHaveLength(2)
    expect(timeInputs.map((input) => input.attributes('placeholder'))).toEqual([
      '请选择时间',
      '请选择时间',
    ])
    const clockIcons = drawerForm().findAll(
      '.el-input__prefix svg[width="14"][height="14"]',
    )
    expect(clockIcons).toHaveLength(2)
    expect(drawerForm().get('input[type="number"]').attributes('placeholder')).toBe('例如：2')

    await mountPanel('form', 'seckill')
    expect(drawerForm().get('input[type="number"]').attributes('placeholder')).toBe('例如：20')
  })

  it.each(['group-buy', 'seckill'] as const)('offers only paid, unused or finished courses when creating %s', async (type) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-23T08:00:00Z'))
    apiClient.defaults.adapter = (async (config) => ({ config, status: 200, statusText: 'OK', headers: {},
      data: config.url === '/admin/promotions' ? { items: [
        { id: 'p1', type: 'group-buy', courseId: 'future', startAt: '2026-12-24T00:00:00Z', endAt: '2026-12-25T00:00:00Z' },
        { id: 'p2', type: 'seckill', courseId: 'active', startAt: '2026-12-22T00:00:00Z', endAt: '2026-12-24T00:00:00Z' },
        { id: 'p3', type: 'group-buy', courseId: 'ended', startAt: '2026-12-21T00:00:00Z', endAt: '2026-12-23T08:00:00Z' },
        { id: 'p4', type: 'seckill', courseId: 'cancelled', startAt: '2026-12-24T00:00:00Z', endAt: '2026-12-25T00:00:00Z', cancelledAt: '2026-12-22T00:00:00Z' },
      ], serverTime: '' } : { items: ['future', 'active', 'ended', 'cancelled', 'unused', 'free'].map((id) => ({
        id, title: id, status: 'published', type: 'video', coverFileId: null, summary: '', instructor: '',
        originalPrice: 200, salePrice: id === 'free' ? 0 : 100, createdAt: '', version: 1, chaptersCount: 0,
      })), total: 6 },
    })) satisfies AxiosAdapter

    await mountPanel('form', type)
    expect(drawerForm().findAll('select option').map((option) => option.attributes('value'))).toEqual([
      '', 'ended', 'cancelled', 'unused',
    ])
    expect((drawerForm().get('select').element as HTMLSelectElement).value).toBe('ended')
  })

  it.each(['group-buy', 'seckill'] as const)('submits the entered %s activity name', async (type) => {
    const fallback = apiClient.defaults.adapter as AxiosAdapter
    let submitted: Record<string, unknown> | undefined
    apiClient.defaults.adapter = (async (config) => {
      if (config.method === 'post' && config.url === '/admin/promotions') {
        submitted = JSON.parse(config.data as string) as Record<string, unknown>
        return { config, status: 201, statusText: 'Created', headers: {}, data: {
          id: 'p2', courseId: 'c1', type, title: submitted.title, price: 9900, version: 1,
          startAt: submitted.startAt, endAt: submitted.endAt, createdAt: '',
        } }
      }
      return fallback(config)
    }) satisfies AxiosAdapter

    const wrapper = await mountPanel('form', type)
    await drawerForm().get('input[placeholder="请输入活动名称"]').setValue('假日学习专场')
    await drawerForm().get('input[placeholder="例如 129.00"]').setValue('99')
    const [start, end] = wrapper.findAllComponents(ElDatePicker)
    start!.vm.$emit('update:modelValue', '2027-01-01T09:00')
    end!.vm.$emit('update:modelValue', '2027-01-02T09:00')
    await nextTick()
    await drawerForm().get('form').trigger('submit')
    await flushPromises()

    expect(submitted).toMatchObject({ title: '假日学习专场', type, courseId: 'c1' })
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
    expect(wrapper.get('tbody tr td').text()).toBe('跨年限时专场')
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
