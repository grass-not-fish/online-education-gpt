import type { AxiosAdapter } from 'axios'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { apiClient } from '@/api/client'
import AdminDashboardView from '@/views/admin/AdminDashboardView.vue'

const original = apiClient.defaults.adapter
afterEach(() => { apiClient.defaults.adapter = original })
const ok = (config: Parameters<AxiosAdapter>[0], data: unknown) =>
  ({ config, data, status: 200, statusText: 'OK', headers: {} })

const days = Array.from({ length: 15 }, (_, index) => ({
  date: `2026-12-${String(index + 1).padStart(2, '0')}`,
  userCount: index + 1,
  orderCount: index,
  orderAmountCents: index * 125,
}))

it('loads eight cards and two full-width trend charts', async () => {
  const calls: string[] = []
  let resolve!: (value: ReturnType<typeof ok>) => void
  apiClient.defaults.adapter = (async (config) => {
    calls.push(config.url ?? '')
    return config.url === '/admin/dashboard/trends' ? ok(config, days) : new Promise((done) => { resolve = done })
  }) satisfies AxiosAdapter
  const wrapper = mount(AdminDashboardView)
  expect(wrapper.text()).toContain('正在汇总业务数据')
  await flushPromises()
  expect(calls).toEqual(['/admin/dashboard/summary', '/admin/dashboard/trends'])
  resolve(ok({ url: '/admin/dashboard/summary' } as never, { todayOrderCount: 2, todayOrderAmountCents: 1250,
    users: 1, publishedCourses: 1, activeGroupBuys: 3, activeSeckills: 4, publishedExams: 2, enabledCoupons: 3 }))
  await flushPromises()
  expect(wrapper.findAll('[data-summary-domain]')).toHaveLength(8)
  expect(wrapper.get('[data-summary-domain="today-orders"] [data-summary-count]').text()).toBe('2')
  expect(wrapper.get('[data-summary-domain="today-amount"] [data-summary-count]').text()).toBe('¥12.50')
  expect(wrapper.get('[data-summary-domain="courses"] [data-summary-count]').text()).toBe('1')
  expect(wrapper.text()).not.toContain('已注册普通用户')
  expect(wrapper.findAll('.chart-card')).toHaveLength(2)
  expect(wrapper.findAll('[data-chart="users"] g[tabindex]')).toHaveLength(15)
  expect(wrapper.findAll('[data-chart="orders"] .bar-day')).toHaveLength(15)
  expect(wrapper.text()).toContain('近 15 日订单数量与金额（不含今日）')
  await wrapper.get('[data-chart="orders"] .bar-day').trigger('mouseenter')
  expect(wrapper.get('[data-chart="orders"] .chart-tooltip').text()).toContain('¥0.00')
  await wrapper.get('[data-chart="users"] g[tabindex]').trigger('mouseenter')
  expect(wrapper.get('[data-chart="users"] .chart-tooltip').text()).toContain('1 人')
})

it('shows zero counts', async () => {
  apiClient.defaults.adapter = (async (config) => ok(config, config.url === '/admin/dashboard/trends' ? days : { todayOrderCount: 0, todayOrderAmountCents: 0,
    users: 0, publishedCourses: 0, activeGroupBuys: 0, activeSeckills: 0, publishedExams: 0, enabledCoupons: 0 })) satisfies AxiosAdapter
  const wrapper = mount(AdminDashboardView)
  await flushPromises()
  expect(wrapper.findAll('[data-summary-count]').map((node) => node.text())).toEqual(['0', '¥0.00', '0', '0', '0', '0', '0', '0'])
})

it('shows a request error without stale cards', async () => {
  apiClient.defaults.adapter = (async () => { throw new Error('offline') }) satisfies AxiosAdapter
  const wrapper = mount(AdminDashboardView)
  await flushPromises()
  expect(wrapper.text()).toContain('暂时无法读取工作台')
  expect(wrapper.findAll('[data-summary-domain]')).toHaveLength(0)
})
