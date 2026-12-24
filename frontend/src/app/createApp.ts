import { createPinia } from 'pinia'
import { createApp, type App } from 'vue'
import type { Router } from 'vue-router'

import AppRoot from '@/App.vue'
import { createZhixuRouter } from '@/router'
import { installAuthGuard } from '@/router/guard'
import { useAuthStore } from '@/stores/authStore'
import { setIdleSessionExpirationHandler } from '@/services/sessionIdle'

interface CreateZhixuAppOptions {
  router?: Router
}

export function createZhixuApp(options: CreateZhixuAppOptions = {}): App<Element> {
  const app = createApp(AppRoot)
  const pinia = createPinia()
  const router = options.router ?? createZhixuRouter()

  app.use(pinia)
  const auth = useAuthStore(pinia)
  setIdleSessionExpirationHandler(() => {
    auth.expireSession()
    if (router.currentRoute.value.meta.requiresAuth) {
      void router.replace({ path: '/login', query: { redirect: router.currentRoute.value.fullPath } })
    }
  })
  installAuthGuard(router, auth)
  app.use(router)

  return app
}
