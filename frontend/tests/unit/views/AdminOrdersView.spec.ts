import { DOMWrapper, flushPromises, mount } from '@vue/test-utils'
import type { AxiosAdapter } from 'axios'
import { afterEach, describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import { apiClient } from '@/api/client'
import AdminSidebar from '@/components/admin/AdminSidebar.vue'
import { routes } from '@/router/routes'
import AdminOrdersView from '@/views/admin/orders/AdminOrdersView.vue'

const originalAdapter = apiClient.defaults.adapter
const order = {
  id: '550e8400-e29b-41d4-a716-446655440201', orderNo: 'ZX20261230001',
  userId: 'u1', courseId: 'c1', purchaseKind: 'group_buy', promotionId: 'p1', groupId: 'g1',
  couponId: null, originalPrice: 12000, currentPrice: 9000, discountAmount: 1000,
  payableAmount: 8000, status: 'paid', expiresAt: null, paidAt: '2026-12-30T07:00:00Z',
  refundedAt: null, createdAt: '2026-12-30T06:00:00Z',
  course: { id: 'c1', title: 'Vue 实战课程' },
  user: { id: 'u1', nickname: '小林', email: 'lin@example.com' },
  promotion: { id: 'p1', title: '跨年拼团' }, coupon: null,
}

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter
  document.body.innerHTML = ''
})

describe('admin order management', () => {
  it('places the admin route and sidebar link after course management', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes })
    await router.push('/admin/orders')
    await router.isReady()
    expect(router.currentRoute.value.name).toBe('admin-orders')
    expect(router.currentRoute.value.matched.some((record) => record.meta.roles?.includes('admin'))).toBe(true)
    expect(router.resolve('/orders').name).not.toBe('admin-orders')
    const sidebar = mount(AdminSidebar, { global: { plugins: [router] } })
    const links = sidebar.findAll('nav a').map((link) => link.text().trim())
    expect(links.findIndex((label) => label.includes('订单管理')))
      .toBe(links.findIndex((label) => label.includes('课程管理')) + 1)
    expect(sidebar.get('a[href="/admin/orders"]').attributes('aria-current')).toBe('page')
  })

  it('searches by both names, filters status and time, and opens the order detail', async () => {
    const calls: Array<{ url?: string; params?: unknown }> = []
    apiClient.defaults.adapter = (async (config) => {
      calls.push({ url: config.url, params: config.params })
      return { config, status: 200, statusText: 'OK', headers: {}, data:
        config.url === '/admin/orders'
          ? { items: [order], page: 1, pageSize: 20, total: 1 }
          : { ...order, quoteId: 'q1', events: [{ id: 'e1', fromStatus: 'pending_payment',
            toStatus: 'paid', reason: 'payment', createdAt: '2026-12-30T07:00:00Z' }] },
      }
    }) satisfies AxiosAdapter

    const wrapper = mount(AdminOrdersView, { attachTo: document.body })
    await flushPromises()
    expect(wrapper.text()).toContain('ZX20261230001')
    expect(wrapper.text()).toContain('Vue 实战课程')
    expect(wrapper.text()).not.toContain('用户名')
    expect(wrapper.find('.filters label').exists()).toBe(false)
    expect(wrapper.get('input[name="username"]').attributes('aria-label')).toBe('用户')
    await wrapper.get('input[name="courseName"]').setValue(' Vue ')
    await wrapper.get('input[name="username"]').setValue(' 林 ')
    await wrapper.get('select[name="status"]').setValue('paid')
    await wrapper.get('select[name="timeRange"]').setValue('fifteen_days')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(calls.at(-1)).toMatchObject({ url: '/admin/orders', params: {
      courseName: 'Vue', username: '林', status: 'paid', timeRange: 'fifteen_days',
      page: 1, pageSize: 20,
    } })
    expect(wrapper.get('button[type="submit"]').text()).toBe('查询')

    await wrapper.get('button.reset-button').trigger('click')
    await flushPromises()
    expect(calls.at(-1)).toEqual({ url: '/admin/orders', params: { page: 1, pageSize: 20 } })
    expect((wrapper.get('input[name="courseName"]').element as HTMLInputElement).value).toBe('')
    expect((wrapper.get('input[name="username"]').element as HTMLInputElement).value).toBe('')
    expect((wrapper.get('select[name="status"]').element as HTMLSelectElement).value).toBe('')
    expect((wrapper.get('select[name="timeRange"]').element as HTMLSelectElement).value).toBe('')

    await wrapper.get('button.order-number').trigger('click')
    await flushPromises()
    expect(calls.at(-1)?.url).toBe(`/admin/orders/${order.id}`)
    const dialog = new DOMWrapper(document.querySelector('.el-dialog') as Element)
    expect(dialog.text()).toContain('订单详情')
    expect(dialog.text()).toContain('跨年拼团')
    expect(dialog.text()).toContain('¥80.00')
    expect(dialog.text()).toContain('状态记录')
  })
})
