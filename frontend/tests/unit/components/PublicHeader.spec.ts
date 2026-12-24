import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'

import PublicHeader from '@/components/common/PublicHeader.vue'
import { useAuthStore } from '@/stores/authStore'
import type { AuthSession } from '@/types/auth'

const routes = [
  { path: '/', component: { template: '<div />' } },
  { path: '/courses', component: { template: '<div />' } },
  { path: '/group-buys', component: { template: '<div />' } },
  { path: '/seckills', component: { template: '<div />' } },
  { path: '/exams', component: { template: '<div />' } },
  { path: '/community', component: { template: '<div />' } },
  { path: '/login', component: { template: '<div />' } },
  { path: '/user', component: { template: '<div />' } },
]

const setViewportWidth = (width: number) => {
  Object.defineProperty(window, 'innerWidth', {
    configurable: true,
    value: width,
    writable: true,
  })
}

const mountHeader = async (width = 1440, session: AuthSession | null = null, avatar = '') => {
  setViewportWidth(width)
  const pinia = createPinia()
  const auth = useAuthStore(pinia)
  auth.session = session
  auth.currentUser = session ? { id: session.userId, email: 'learner@example.com', nickname: '知序学员',
    avatar, gender: 'unspecified', role: session.role } : null
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push('/')
  await router.isReady()

  return mount(PublicHeader, {
    global: { plugins: [pinia, router] },
  })
}

describe('PublicHeader', () => {
  it('keeps exams out of guest navigation and offers login', async () => {
    const wrapper = await mountHeader()

    expect(wrapper.text()).not.toContain('考试')
    expect(wrapper.text()).toContain('课程')
    expect(wrapper.text()).toContain('社区')
    expect(wrapper.text()).not.toContain('全部课程')
    expect(wrapper.text()).not.toContain('学习社区')
    expect(wrapper.get('[data-auth-action]').attributes('href')).toBe('/login')
  })

  it('shows exams and the profile entry to a signed-in learner', async () => {
    const wrapper = await mountHeader(1440, {
      userId: 'user-demo',
      role: 'user',
      signedInAt: '2026-11-06T00:00:00.000Z',
    })

    expect(wrapper.text()).toContain('考试')
    expect(wrapper.text()).toContain('知序学员')
    expect(wrapper.get('[data-account-menu] [data-auth-action]').text()).toContain('知序学员')
    expect(wrapper.get('[data-account-menu] a').attributes('href')).toBe('/user')
    expect(wrapper.get('[data-account-menu] button').text()).toBe('退出')
    expect(wrapper.text()).not.toContain('learner@example.com')
  })

  it('renders the saved preset avatar theme for a signed-in learner', async () => {
    const wrapper = await mountHeader(1440, {
      userId: 'user-demo',
      role: 'user',
      signedInAt: '2026-11-06T00:00:00.000Z',
    }, 'avatar-gold')

    expect(wrapper.get('[data-user-avatar]').attributes('data-avatar')).toBe('avatar-gold')
    expect(wrapper.get('[data-user-avatar]').classes()).toContain('user-avatar--gold')
    expect(wrapper.find('[data-user-avatar] img').exists()).toBe(false)
  })

  it('renders an uploaded avatar in the header', async () => {
    const wrapper = await mountHeader(1440, {
      userId: 'user-demo',
      role: 'user',
      signedInAt: '2026-11-06T00:00:00.000Z',
    }, '/api/files/avatar-1')

    expect(wrapper.get('[data-user-avatar] img').attributes('src')).toBe('/api/files/avatar-1')
  })

  it.each([
    [1440, 'expanded'],
    [768, 'collapsed'],
    [360, 'collapsed'],
  ] as const)('uses the %s px navigation layout without hiding auth', async (width, mode) => {
    const wrapper = await mountHeader(width)

    expect(wrapper.get('[data-public-header]').attributes('data-nav-mode')).toBe(mode)
    expect(wrapper.find('[data-auth-action]').exists()).toBe(true)
    expect(wrapper.find(mode === 'expanded' ? '[data-desktop-nav]' : '[data-mobile-nav]').exists()).toBe(
      true,
    )
  })
})
