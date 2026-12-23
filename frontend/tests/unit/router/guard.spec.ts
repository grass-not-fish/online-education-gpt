import { describe, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter, type RouteRecordRaw } from 'vue-router'

import { getPostLoginDestination, installAuthGuard, type AuthGuardState } from '@/router/guard'

const routes: RouteRecordRaw[] = [
  { path: '/', component: { template: '<div />' } },
  { path: '/login', component: { template: '<div />' } },
  { path: '/403', component: { template: '<div />' } },
  { path: '/checkout/:courseId', component: { template: '<div />' }, meta: { requiresAuth: true, roles: ['user'] } },
  { path: '/admin', component: { template: '<div />' }, meta: { requiresAuth: true, roles: ['admin'] } },
]
const guarded = (role: 'user' | 'admin' | null, initializeAuth = vi.fn(async () => {})) => {
  const router = createRouter({ history: createMemoryHistory(), routes })
  installAuthGuard(router, { session: role ? { userId: 'user-1', role, signedInAt: '' } : null, initializeAuth } as AuthGuardState)
  return { router, initializeAuth }
}

describe('authentication route guard', () => {
  it('waits for initialization before redirecting a visitor to login', async () => {
    let release!: () => void
    const initialized = new Promise<void>((resolve) => { release = resolve })
    const { router, initializeAuth } = guarded(null, vi.fn(() => initialized))
    const navigation = router.push('/checkout/course-1?from=course')
    await Promise.resolve()
    expect(router.currentRoute.value.fullPath).toBe('/')
    release()
    await navigation
    expect(initializeAuth).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.fullPath).toBe('/login?redirect=/checkout/course-1?from=course')
  })

  it('allows restored user identity into a protected page', async () => {
    const state: AuthGuardState = { session: null, initializeAuth: async () => { state.session = { userId: 'user-1', role: 'user', signedInAt: '' } } }
    const router = createRouter({ history: createMemoryHistory(), routes })
    installAuthGuard(router, state)
    await router.push('/checkout/course-1')
    expect(router.currentRoute.value.fullPath).toBe('/checkout/course-1')
  })

  it('rejects a user from admin routes and confines admins to admin home', async () => {
    const user = guarded('user').router
    await user.push('/admin')
    expect(user.currentRoute.value.fullPath).toBe('/403')
    const admin = guarded('admin').router
    await admin.push('/')
    expect(admin.currentRoute.value.fullPath).toBe('/admin')
  })

  it('uses only safe local redirects after login', () => {
    expect(getPostLoginDestination({ userId: 'a', role: 'admin', signedInAt: '' }, '/checkout/c1')).toBe('/admin')
    expect(getPostLoginDestination({ userId: 'a', role: 'user', signedInAt: '' }, '/checkout/c1')).toBe('/checkout/c1')
    expect(getPostLoginDestination({ userId: 'a', role: 'user', signedInAt: '' }, '//evil.example')).toBe('/user')
  })
})
