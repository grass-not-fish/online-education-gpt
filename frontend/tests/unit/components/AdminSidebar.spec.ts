import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import AdminSidebar from '@/components/admin/AdminSidebar.vue'

const mountSidebar = async (path = '/admin') => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/admin', component: { template: '<div />' } },
      { path: '/admin/:pathMatch(.*)*', component: { template: '<div />' } },
    ],
  })
  await router.push(path)
  await router.isReady()
  return mount(AdminSidebar, { global: { plugins: [router] } })
}

describe('AdminSidebar', () => {
  it('exposes every in-scope administration module and no excluded module', async () => {
    const wrapper = await mountSidebar()
    const labels = wrapper.findAll('nav a').map((link) =>
      link.text().replace(link.get('.nav-mark').text(), '').trim(),
    )

    expect(labels).toEqual([
      '工作台',
      '课程管理',
      '订单管理',
      '拼团管理',
      '秒杀管理',
      '题库管理',
      '考试管理',
      '优惠券',
      '屏蔽词',
    ])
    expect(wrapper.text()).not.toContain('用户管理')
    expect(wrapper.text()).not.toContain('内容审核')
  })

  it('marks the owning module active for nested routes', async () => {
    const wrapper = await mountSidebar('/admin/exams/exam-1')
    const activeLinks = wrapper.findAll('nav a.is-active')

    expect(activeLinks).toHaveLength(1)
    expect(activeLinks[0]?.text()).toContain('考试管理')
    expect(activeLinks[0]?.attributes('aria-current')).toBe('page')
  })
})
