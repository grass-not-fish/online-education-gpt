import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const spec = JSON.parse(
  readFileSync(resolve(process.cwd(), '../backend/openapi.json'), 'utf8'),
)

const operation = (path: string, method: string) => spec.paths[path]?.[method]
const responseRef = (path: string, method: string, status: number) =>
  operation(path, method)?.responses?.[status]?.content?.['application/json']?.schema?.$ref
const requestRef = (path: string, method: string) =>
  operation(path, method)?.requestBody?.content?.['application/json']?.schema?.$ref
const parameters = (path: string, method: string) => operation(path, method)?.parameters ?? []

describe('frontend API contract', () => {
  it('describes login request, public user response, and cookie based refresh', () => {
    expect(requestRef('/api/auth/login', 'post')).toBe('#/components/schemas/LoginDto')
    expect(responseRef('/api/auth/login', 'post', 200)).toBe(
      '#/components/schemas/AuthSessionDto',
    )
    expect(spec.components.schemas.AuthSessionDto.required).toEqual(['accessToken', 'user'])
    expect(responseRef('/api/auth/refresh', 'post', 200)).toBe(
      '#/components/schemas/AuthSessionDto',
    )
    expect(operation('/api/auth/logout', 'post').responses).toHaveProperty('204')
  })

  it('describes public course pagination and summary fields', () => {
    expect(responseRef('/api/courses', 'get', 200)).toBe(
      '#/components/schemas/CoursePageDto',
    )
    expect(parameters('/api/courses', 'get')).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ in: 'query', name: 'page' }),
        expect.objectContaining({ in: 'query', name: 'pageSize' }),
        expect.objectContaining({ in: 'query', name: 'keyword' }),
      ]),
    )
    expect(spec.components.schemas.CourseSummaryDto.properties.salePrice.type).toBe('integer')
  })

  it('describes quote and order bodies, responses, and authorization', () => {
    expect(requestRef('/api/orders/quotes', 'post')).toBe('#/components/schemas/QuoteDto')
    expect(responseRef('/api/orders/quotes', 'post', 201)).toBe(
      '#/components/schemas/QuoteResponseDto',
    )
    expect(requestRef('/api/orders', 'post')).toBe('#/components/schemas/CreateOrderDto')
    expect(responseRef('/api/orders', 'post', 201)).toBe(
      '#/components/schemas/OrderResponseDto',
    )
    expect(spec.components.schemas.CreateOrderDto.required).toContain('quoteId')
    expect(parameters('/api/orders', 'post')).toContainEqual(
      expect.objectContaining({ in: 'header', name: 'Idempotency-Key', required: true }),
    )
    expect(operation('/api/orders', 'post').security).toEqual([{ bearer: [] }])
  })

  it('describes exam submission and admin course version precondition', () => {
    expect(requestRef('/api/attempts/{id}/submit', 'post')).toBe(
      '#/components/schemas/SubmitDto',
    )
    expect(responseRef('/api/attempts/{id}/submit', 'post', 201)).toBe(
      '#/components/schemas/AttemptResultDto',
    )
    expect(operation('/api/attempts/{id}/submit', 'post').security).toEqual([{ bearer: [] }])
    expect(parameters('/api/admin/courses/{id}', 'patch')).toContainEqual(
      expect.objectContaining({ in: 'header', name: 'If-Match', required: true }),
    )
    expect(operation('/api/admin/courses/{id}', 'patch').security).toEqual([{ bearer: [] }])
    expect(operation('/api/admin/courses/{id}', 'patch').responses).toHaveProperty('428')
  })

  it('uses the standard structured error contract', () => {
    expect(responseRef('/api/orders', 'post', 201)).toBeTruthy()
    expect(
      operation('/api/orders', 'post').responses.default.content['application/json'].schema.$ref,
    ).toBe('#/components/schemas/ApiErrorDto')
    expect(spec.components.schemas.ApiErrorDto.required).toEqual([
      'code', 'message', 'requestId',
    ])
  })
})
