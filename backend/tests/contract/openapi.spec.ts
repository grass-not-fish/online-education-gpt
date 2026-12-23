import { readFileSync } from 'node:fs';

function at(root: unknown, ...keys: string[]): unknown {
  return keys.reduce<unknown>(
    (value, key) =>
      typeof value === 'object' && value !== null && key in value
        ? (value as Record<string, unknown>)[key]
        : undefined,
    root,
  );
}

describe('exported OpenAPI contract', () => {
  it('contains the home, user overview, commerce and content families', () => {
    const spec: unknown = JSON.parse(readFileSync('openapi.json', 'utf8'));
    for (const path of [
      '/api/home/featured',
      '/api/home/promotions',
      '/api/me/overview',
      '/api/courses',
      '/api/courses/{id}',
      '/api/admin/courses',
      '/api/admin/uploads/images',
      '/api/admin/uploads/media',
      '/api/me/learning',
      '/api/me/favorites',
      '/api/me/coupons',
      '/api/orders',
      '/api/orders/quotes',
      '/api/me/orders',
      '/api/payments/{id}/simulate',
      '/api/group-buys',
      '/api/seckills',
      '/api/me/exam-attempts',
      '/api/exams',
      '/api/community/posts',
      '/api/me/posts',
      '/api/admin/blocked-words',
      '/api/auth/login',
    ]) {
      expect(at(spec, 'paths')).toHaveProperty(path);
    }
    expect(
      at(
        spec,
        'paths',
        '/api/me/overview',
        'get',
        'responses',
        '200',
        'content',
        'application/json',
        'schema',
        '$ref',
      ),
    ).toBe('#/components/schemas/OverviewDto');
    expect(at(spec, 'components', 'schemas', 'OverviewDto', 'required')).toEqual([
      'learning',
      'orders',
      'coupons',
      'exams',
      'posts',
    ]);
    expect(
      at(spec, 'components', 'schemas', 'CourseCreateDto', 'properties', 'salePrice', 'type'),
    ).toBe('integer');
    expect(
      at(spec, 'components', 'schemas', 'CourseCreateDto', 'properties', 'originalPrice', 'type'),
    ).toBe('integer');
    expect(
      at(spec, 'components', 'schemas', 'CourseCreateDto', 'properties', 'type', 'enum'),
    ).toEqual(['video', 'audio', 'article']);
    expect(
      at(spec, 'components', 'schemas', 'QuoteDto', 'properties', 'purchaseKind', 'enum'),
    ).toEqual(['regular', 'group-buy', 'seckill']);
    expect(at(spec, 'paths', '/api/orders', 'post', 'parameters')).toContainEqual(
      expect.objectContaining({ in: 'header', name: 'Idempotency-Key', required: true }),
    );
    expect(
      at(
        spec,
        'paths',
        '/api/orders',
        'post',
        'responses',
        'default',
        'content',
        'application/json',
        'schema',
        '$ref',
      ),
    ).toBe('#/components/schemas/ApiErrorDto');
    expect(at(spec, 'components', 'schemas', 'ApiErrorDto', 'required')).toEqual([
      'code',
      'message',
      'requestId',
    ]);
    expect(
      at(spec, 'components', 'schemas', 'HomePromotionsDto', 'properties', 'serverTime', 'format'),
    ).toBe('date-time');
    expect(
      at(spec, 'components', 'schemas', 'HomePromotionDto', 'properties', 'price', 'type'),
    ).toBe('integer');
  });
});
