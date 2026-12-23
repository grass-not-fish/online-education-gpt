import { expect, test } from '@playwright/test'

test.skip(!process.env.E2E_DATABASE_URL || !process.env.E2E_SECKILL_ID || !process.env.E2E_GROUP_BUY_ID,
  'Requires isolated seeded API with E2E_SECKILL_ID and E2E_GROUP_BUY_ID')

test('promotion purchases use server quotes and replay one logical submission', async ({ request }) => {
  for (const [kind, id, endpoint] of [
    ['group-buy', process.env.E2E_GROUP_BUY_ID, `/api/group-buys/${process.env.E2E_GROUP_BUY_ID}/groups`],
    ['seckill', process.env.E2E_SECKILL_ID, `/api/seckills/${process.env.E2E_SECKILL_ID}/purchase`],
  ] as const) {
    const email = `promotion-${crypto.randomUUID()}@example.com`
    const password = 'Demo1234'
    expect((await request.post('/api/auth/register', { data: { email, password, nickname: '活动测试学员' } })).ok()).toBeTruthy()
    const login = await request.post('/api/auth/login', { data: { email, password } })
    expect(login.ok()).toBeTruthy()
    const { accessToken } = await login.json() as { accessToken: string }
    const headers = { Authorization: `Bearer ${accessToken}` }
    const detail = await request.get(kind === 'group-buy' ? `/api/group-buys/${id}` : `/api/seckills/${id}`)
    expect(detail.ok()).toBeTruthy()
    const promotion = await detail.json() as { courseId: string; lifecycle: string }
    expect(promotion.lifecycle).toBe('active')
    const quote = await request.post('/api/orders/quotes', {
      headers, data: { courseId: promotion.courseId, purchaseKind: kind, promotionId: id },
    })
    expect(quote.ok()).toBeTruthy()
    const { id: quoteId } = await quote.json() as { id: string }
    const key = crypto.randomUUID()
    const options = { headers: { ...headers, 'Idempotency-Key': key }, data: { quoteId } }
    const first = await request.post(endpoint, options)
    expect(first.ok()).toBeTruthy()
    const replay = await request.post(endpoint, options)
    expect(replay.ok()).toBeTruthy()
    expect(await replay.json()).toEqual(await first.json())
    const duplicate = await request.post(endpoint, { ...options, headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() } })
    expect(duplicate.status()).toBe(409)
  }
})
