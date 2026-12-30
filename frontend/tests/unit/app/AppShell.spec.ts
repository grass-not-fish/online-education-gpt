import type { App } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import type { AxiosAdapter } from 'axios'

import { createZhixuApp } from '@/app/createApp'
import { apiClient } from '@/api/client'
import { createZhixuRouter } from '@/router'
import type { UserRole } from '@/types/auth'
import { stopIdleSession } from '@/services/sessionIdle'

const originalAdapter = apiClient.defaults.adapter

describe('application shell', () => {
  let app: App<Element> | undefined

  const mountRoute = async (path: string, role?: UserRole) => {
    apiClient.defaults.adapter = (async (config) => {
      if (!role) throw new Error('guest')
      const user = { id: `user-${role}`, email: `${role}@example.com`, nickname: '知序用户',
        avatarFileId: null, gender: 'undisclosed', role }
      return { config, status: 200, statusText: 'OK', headers: {},
        data: config.url === '/auth/refresh' ? { accessToken: 'token', user }
          : config.url === '/me' ? user
            : config.url === '/admin/dashboard/trends' ? []
            : config.url === '/admin/dashboard/summary' ? { todayOrderCount: 0, todayOrderAmountCents: 0, todayRefundedOrderCount: 0,
              users: 0, publishedCourses: 0, activeGroupBuys: 0, activeSeckills: 0, enabledCoupons: 0 }
              : { items: [], total: 0 } }
    }) satisfies AxiosAdapter
    const router = createZhixuRouter()
    app = createZhixuApp({ router })
    const host = document.createElement('div')
    document.body.append(host)

    await router.push(path)
    await router.isReady()
    app.mount(host)

    return host
  }

  afterEach(() => {
    app?.unmount()
    app = undefined
    apiClient.defaults.adapter = originalAdapter
    stopIdleSession()
  })

  it('renders the route inside the selected layout', async () => {
    const host = await mountRoute('/')

    expect(host.querySelector('[data-layout="user"]')).toBeTruthy()
    expect(host.textContent).toContain('知序课堂')
  })

  it.each([
    ['/user', 'user-center', 'user'],
    ['/admin', 'admin', 'admin'],
    ['/login', 'auth', undefined],
  ] as const)('renders %s inside the %s layout', async (path, layout, role) => {
    const host = await mountRoute(path, role)

    expect(host.querySelector(`[data-layout="${layout}"]`)).toBeTruthy()
  })

  it('does not expose a user-site escape link in the admin sidebar', async () => {
    const host = await mountRoute('/admin', 'admin')

    expect(host.textContent).not.toContain('查看用户端')
    expect(host.querySelector('.site-link')).toBeNull()
  })

  it('registers every route declared by the information architecture', () => {
    const router = createZhixuRouter()
    const expectedPaths = [
      '/',
      '/courses',
      '/courses/:id',
      '/courses/:id/learn',
      '/group-buys',
      '/group-buys/:id',
      '/seckills',
      '/seckills/:id',
      '/exams',
      '/exams/:id',
      '/exams/:id/take',
      '/community',
      '/community/:id',
      '/community/create',
      '/checkout/:courseId',
      '/payment/success',
      '/login',
      '/register',
      '/403',
      '/user',
      '/user/study-records',
      '/user/orders',
      '/user/exams',
      '/user/posts',
      '/user/coupons',
      '/user/favorites',
      '/user/profile',
      '/user/password',
      '/admin/login',
      '/admin',
      '/admin/courses',
      '/admin/courses/create',
      '/admin/courses/:id',
      '/admin/group-buys',
      '/admin/seckills',
      '/admin/questions',
      '/admin/questions/create',
      '/admin/exams',
      '/admin/exams/create',
      '/admin/exams/:id',
      '/admin/blocked-words',
      '/admin/coupons',
      '/admin/coupons/create',
    ]

    expect(router.getRoutes().map((route) => route.path)).toEqual(
      expect.arrayContaining(expectedPaths),
    )
  })
})
