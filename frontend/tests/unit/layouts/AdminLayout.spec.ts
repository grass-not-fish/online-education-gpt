import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'

import AdminLayout from '@/layouts/AdminLayout.vue'

const mountLayout = async (path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: '/admin',
        component: AdminLayout,
        children: [
          { path: '', component: { template: '<p>工作台</p>' } },
          { path: 'courses', component: { template: '<p>课程列表</p>' } },
          { path: 'courses/create', component: { template: '<p>创建课程</p>' } },
          { path: 'courses/:id', component: { template: '<p>课程详情</p>' } },
          { path: 'coupons/create', component: { template: '<p>创建优惠券</p>' } },
          {
            path: 'blocked-words',
            component: { template: '<p>屏蔽词页面</p>' },
            meta: { title: '屏蔽词' },
          },
          { path: ':pathMatch(.*)*', component: { template: '<p>其他页面</p>' } },
        ],
      },
    ],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(AdminLayout, {
    global: {
      plugins: [createPinia(), router],
      stubs: { RouterView: { template: '<div />' } },
    },
  })
  await flushPromises()
  return wrapper
}

describe('AdminLayout navigation', () => {
  it.each([
    ['/admin/courses', '课程管理'],
    ['/admin/courses/create', '课程管理'],
    ['/admin/courses/course-writing', '课程管理'],
    ['/admin/coupons/create', '优惠券'],
  ])('highlights the owning module for %s', async (path, label) => {
    const wrapper = await mountLayout(path)
    const activeLinks = wrapper.findAll('nav a.is-active')

    expect(activeLinks).toHaveLength(1)
    expect(activeLinks[0]?.text()).toContain(label)
    expect(activeLinks[0]?.attributes('aria-current')).toBe('page')
  })

  it('highlights only the dashboard on the admin root', async () => {
    const wrapper = await mountLayout('/admin')
    const activeLinks = wrapper.findAll('nav a.is-active')

    expect(activeLinks).toHaveLength(1)
    expect(activeLinks[0]?.text()).toContain('工作台')
  })

  it('shows only the current page title in the header', async () => {
    const wrapper = await mountLayout('/admin/blocked-words')
    const header = wrapper.get('.admin-header')

    expect(header.text()).toContain('屏蔽词')
    expect(header.text()).not.toContain('管理控制台')
  })

  it('shows only avatar, name and logout in the admin account area', async () => {
    const wrapper = await mountLayout('/admin')
    const account = wrapper.get('.admin-user')
    expect(account.text()).toContain('管理员')
    expect(account.get('button').text()).toBe('退出')
    expect(account.text()).not.toContain('@')
    expect(account.find('a').exists()).toBe(false)
  })
})
