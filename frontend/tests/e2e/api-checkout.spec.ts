import { expect, test } from '@playwright/test'

test.skip(!process.env.E2E_DATABASE_URL, 'Requires isolated seeded API E2E environment')

test('quotes, creates, pays, and restores an order from the API', async ({ request }) => {
  const email = `checkout-${crypto.randomUUID()}@example.com`
  const password = 'Demo1234'
  const registered = await request.post('/api/auth/register', {
    data: { email, password, nickname: '结算测试学员' },
  })
  expect(registered.ok()).toBeTruthy()
  const login = await request.post('/api/auth/login', { data: { email, password } })
  expect(login.ok()).toBeTruthy()
  const { accessToken } = await login.json() as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const courses = await request.get('/api/courses', { headers })
  const page = await courses.json() as { items: Array<{ id: string }> }
  const courseId = page.items[0]?.id
  expect(courseId).toBeTruthy()
  const quote = await request.post('/api/orders/quotes', {
    headers, data: { courseId, purchaseKind: 'regular' },
  })
  expect(quote.ok()).toBeTruthy()
  const quoted = await quote.json() as { id: string; payableAmount: number }
  const order = await request.post('/api/orders', {
    headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() },
    data: { quoteId: quoted.id },
  })
  expect(order.ok()).toBeTruthy()
  let created = await order.json() as { id: string; status: string; payableAmount: number }
  expect(created.payableAmount).toBe(quoted.payableAmount)
  if (created.status === 'pending_payment') {
    const payment = await request.post(`/api/payments/${created.id}/simulate`, {
      headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() },
    })
    expect(payment.ok()).toBeTruthy()
    created = await payment.json() as typeof created
  }
  expect(created.status).toBe('paid')
  const history = await request.get('/api/me/orders', { headers })
  expect(history.ok()).toBeTruthy()
  const saved = await history.json() as { items: Array<{ id: string; payableAmount: number }> }
  expect(saved.items).toContainEqual(expect.objectContaining({
    id: created.id, payableAmount: created.payableAmount,
  }))
})
