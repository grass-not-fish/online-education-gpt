import type { Router } from 'vue-router'

import type { AuthSession } from '@/types/auth'

export interface AuthGuardState {
  session: AuthSession | null
  initializeAuth(): Promise<void>
}

/** 登录后的去向：管理员固定进入管理端，普通用户可回到原受保护页面。 */
export const getPostLoginDestination = (
  session: AuthSession,
  redirect?: string,
): string => {
  if (session.role === 'admin') return '/admin'
  return redirect?.startsWith('/') && !redirect.startsWith('//') ? redirect : '/user'
}

/** 在受保护导航前恢复身份，再检查服务端确认的角色。 */
export const installAuthGuard = (router: Router, auth: AuthGuardState): void => {
  let initialization: Promise<void> | null = null
  router.beforeEach(async (to) => {
    initialization ??= auth.initializeAuth()
    await initialization
    if (
      auth.session?.role === 'admin' &&
      (!to.path.startsWith('/admin') || to.path === '/admin/login')
    ) {
      return { path: '/admin' }
    }

    if (!to.meta.requiresAuth) return true

    if (!auth.session) {
      return { path: '/login', query: { redirect: to.fullPath } }
    }

    if (to.meta.roles?.length && !to.meta.roles.includes(auth.session.role)) {
      return { path: '/403' }
    }

    return true
  })
}
