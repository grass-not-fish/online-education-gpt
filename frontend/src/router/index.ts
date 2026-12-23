import { createRouter, createWebHistory, type Router, type RouterHistory } from 'vue-router'

import { routes } from '@/router/routes'

export function createZhixuRouter(
  history: RouterHistory = createWebHistory(import.meta.env.BASE_URL),
): Router {
  return createRouter({
    history,
    routes,
    scrollBehavior: () => ({ top: 0 }),
  })
}

export default createZhixuRouter()
