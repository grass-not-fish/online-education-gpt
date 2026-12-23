import { expect, test } from '@playwright/test'

test.skip(!process.env.E2E_DATABASE_URL || !process.env.E2E_EXAM_ID,
  'Requires isolated seeded API with E2E_EXAM_ID')

test('restores one attempt, saves an answer and returns the persisted result', async ({ request }) => {
  const email = `exam-${crypto.randomUUID()}@example.com`
  const password = 'Demo1234'
  expect((await request.post('/api/auth/register', { data: { email, password, nickname: '考试测试学员' } })).ok()).toBeTruthy()
  const login = await request.post('/api/auth/login', { data: { email, password } })
  expect(login.ok()).toBeTruthy()
  const { accessToken } = await login.json() as { accessToken: string }
  const headers = { Authorization: `Bearer ${accessToken}` }
  const examId = process.env.E2E_EXAM_ID!
  const detail = await request.get(`/api/exams/${examId}`, { headers })
  expect(detail.ok()).toBeTruthy()
  const exam = await detail.json() as { questions: Array<{ id: string; options: Array<{ id: string }> }> }
  const first = await request.post(`/api/exams/${examId}/attempts`, { headers })
  expect(first.ok()).toBeTruthy()
  const started = await first.json() as { id: string }
  const restored = await request.post(`/api/exams/${examId}/attempts`, { headers })
  expect((await restored.json() as { id: string }).id).toBe(started.id)
  const question = exam.questions[0]!
  const selectedOptionIds = [question.options[0]!.id]
  expect((await request.put(`/api/attempts/${started.id}/answers/${question.id}`, {
    headers, data: { selectedOptionIds },
  })).ok()).toBeTruthy()
  const submitKey = crypto.randomUUID()
  const submitted = await request.post(`/api/attempts/${started.id}/submit`, {
    headers: { ...headers, 'Idempotency-Key': submitKey }, data: { answers: [{ questionSnapshotId: question.id, selectedOptionIds }] },
  })
  expect(submitted.ok()).toBeTruthy()
  const result = await submitted.json() as { id: string; status: string; score: number }
  const replay = await request.post(`/api/attempts/${started.id}/submit`, { headers: { ...headers, 'Idempotency-Key': crypto.randomUUID() }, data: {} })
  expect((await replay.json() as typeof result).score).toBe(result.score)
  const saved = await request.get(`/api/exam-attempts/${started.id}`, { headers })
  expect((await saved.json() as typeof result).status).toBe(result.status)
})
