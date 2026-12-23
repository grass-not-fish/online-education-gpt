import { expect, test } from '@playwright/test'

test.skip(!process.env.E2E_DATABASE_URL, 'Requires isolated seeded API E2E environment')

test('replays one logical order submission with the same key', async ({ request }) => {
  const email = `concurrency-${crypto.randomUUID()}@example.com`
  const password = 'Demo1234'
  expect((await request.post('/api/auth/register', { data: { email, password, nickname: '并发测试学员' } })).ok()).toBeTruthy()
  const login = await request.post('/api/auth/login', { data: { email, password } })
  expect(login.ok()).toBeTruthy()
  const token = (await login.json() as { accessToken: string }).accessToken
  const headers = { Authorization: `Bearer ${token}` }
  const courses = await request.get('/api/courses?page=1&pageSize=10', { headers })
  expect(courses.ok()).toBeTruthy()
  const courseId = (await courses.json() as { items: Array<{ id: string }> }).items[0]?.id
  expect(courseId).toBeTruthy()
  const quote = await request.post('/api/orders/quotes', { headers, data: { courseId, purchaseKind: 'regular' } })
  expect(quote.ok()).toBeTruthy()
  const quoteId = (await quote.json() as { id: string }).id
  const key = crypto.randomUUID()
  const create = () => request.post('/api/orders', { headers: { ...headers, 'Idempotency-Key': key }, data: { quoteId } })
  const [first, second] = await Promise.all([create(), create()])
  expect(first.ok()).toBeTruthy()
  expect(second.ok()).toBeTruthy()
  const firstOrder = await first.json() as { id: string }
  const secondOrder = await second.json() as { id: string }
  expect(secondOrder.id).toBe(firstOrder.id)
  const replay = await create()
  expect(replay.ok()).toBeTruthy()
  expect((await replay.json() as { id: string }).id).toBe(firstOrder.id)
  const newKey = await request.post('/api/orders', {
    headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() }, data: { quoteId },
  })
  expect(newKey.ok()).toBeTruthy()
  expect((await newKey.json() as { id: string }).id).toBe(firstOrder.id)
  const anotherQuote = await request.post('/api/orders/quotes', {
    headers, data: { courseId, purchaseKind: 'regular' },
  })
  expect(anotherQuote.ok()).toBeTruthy()
  const reusedKey = await request.post('/api/orders', {
    headers: { ...headers, 'Idempotency-Key': key },
    data: { quoteId: (await anotherQuote.json() as { id: string }).id },
  })
  expect(reusedKey.status()).toBe(409)
  expect((await reusedKey.json() as { code: string }).code).toBe('IDEMPOTENCY_KEY_REUSED')
  const history = await request.get('/api/me/orders', { headers })
  expect(history.ok()).toBeTruthy()
  const orders = await history.json() as { items: Array<{ id: string }> }
  expect(orders.items.filter((order) => order.id === firstOrder.id)).toHaveLength(1)
})
