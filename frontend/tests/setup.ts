import { afterEach, vi } from 'vitest'

Object.defineProperty(window, 'scrollTo', {
  configurable: true,
  value: vi.fn(),
  writable: true,
})

afterEach(() => {
  document.body.innerHTML = ''
  for (const key of ['zhixu.auth.v1', 'zhixu.users.v1', 'zhixu.courses.v1', 'zhixu.orders.v1',
    'zhixu.learning.v1', 'zhixu.exams.v1', 'zhixu.questions.v1', 'zhixu.community.v1',
    'zhixu.promotions.v1', 'zhixu.coupons.v1', 'zhixu.favorites.v1']) {
    localStorage.removeItem(key)
  }
})
