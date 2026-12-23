import { expect, test } from '@playwright/test'

test.skip(!process.env.E2E_DATABASE_URL || !process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD,
  'Requires isolated API database and seeded administrator credentials')

test('guest, learner, and administrator use API-backed routes', async ({ request }) => {
  const guestCourses = await request.get('/api/courses?page=1&pageSize=10')
  expect(guestCourses.ok()).toBeTruthy()
  const guestPage = await guestCourses.json() as { items: Array<{ id: string }> }
  expect(Array.isArray(guestPage.items)).toBe(true)
  const guestAdmin = await request.get('/api/admin/dashboard/summary')
  expect(guestAdmin.status()).toBe(401)

  const email = `journey-${crypto.randomUUID()}@example.com`
  const password = 'Demo1234'
  const registered = await request.post('/api/auth/register', {
    data: { email, password, nickname: '旅程测试学员' },
  })
  expect(registered.ok()).toBeTruthy()
  const learnerLogin = await request.post('/api/auth/login', { data: { email, password } })
  expect(learnerLogin.ok()).toBeTruthy()
  const learnerToken = (await learnerLogin.json() as { accessToken: string }).accessToken
  const learnerHeaders = { Authorization: `Bearer ${learnerToken}` }
  const me = await request.get('/api/me', { headers: learnerHeaders })
  expect(me.ok()).toBeTruthy()
  expect((await me.json() as { email: string }).email).toBe(email)
  expect((await request.get('/api/admin/dashboard/summary', { headers: learnerHeaders })).status()).toBe(403)

  const adminLogin = await request.post('/api/auth/login', {
    data: { email: process.env.E2E_ADMIN_EMAIL, password: process.env.E2E_ADMIN_PASSWORD },
  })
  expect(adminLogin.ok()).toBeTruthy()
  const adminToken = (await adminLogin.json() as { accessToken: string }).accessToken
  const summary = await request.get('/api/admin/dashboard/summary', {
    headers: { Authorization: `Bearer ${adminToken}` },
  })
  expect(summary.ok()).toBeTruthy()
  expect(await summary.json()).toMatchObject({ users: expect.any(Number), courses: expect.any(Number),
    groupBuys: expect.any(Number), seckills: expect.any(Number), exams: expect.any(Number), coupons: expect.any(Number) })
})
