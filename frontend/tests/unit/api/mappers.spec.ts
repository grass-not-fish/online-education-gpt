import { describe, expect, it } from 'vitest'

import { fileUrl, fromDtoGender, toDtoGender, fromDtoPurchaseKind, toDtoPurchaseKind, fromDtoOrderStatus, mapCourseSummary, mapOrder } from '@/api/mappers'

describe('API mappers', () => {
  it('maps gender in both directions and rejects unknown values', () => {
    expect(fromDtoGender('undisclosed')).toBe('unspecified')
    expect(toDtoGender('unspecified')).toBe('undisclosed')
    expect(fromDtoGender('female')).toBe('female')
    expect(() => fromDtoGender('unknown')).toThrow(/gender.*unknown/i)
  })

  it('maps purchase kinds in both directions and rejects unknown values', () => {
    expect(fromDtoPurchaseKind('group_buy')).toBe('group-buy')
    expect(toDtoPurchaseKind('group-buy')).toBe('group_buy')
    expect(() => fromDtoPurchaseKind('other')).toThrow(/purchaseKind.*other/i)
  })

  it.each([
    ['pending_payment', 'pending-payment'], ['pending_group', 'pending-group'],
    ['paid', 'paid'], ['refunded', 'refunded'], ['cancelled', 'cancelled'],
  ])('maps order status %s', (input, expected) => {
    expect(fromDtoOrderStatus(input)).toBe(expected)
  })

  it('maps file IDs to public URLs and keeps integer cents unchanged', () => {
    expect(fileUrl('abc-123')).toBe('/api/files/abc-123')
    expect(fileUrl(null)).toBe('')
    expect(mapOrder({ id: 'o1', courseId: 'c1', purchaseKind: 'group_buy', status: 'pending_group', originalPrice: 10001, currentPrice: 9001, discountAmount: 500, payableAmount: 8501 })).toMatchObject({
      id: 'o1', purchaseKind: 'group-buy', status: 'pending-group', originalPrice: 10001,
      currentPrice: 9001, discountAmount: 500, payableAmount: 8501,
    })
    expect(() => fromDtoOrderStatus('unknown')).toThrow(/orderStatus.*unknown/i)
  })

  it('maps a course summary without inventing detail-only fields', () => {
    const summary = mapCourseSummary({ id: 'c1', title: '课程', type: 'video', coverFileId: 'file-1', summary: '简介', instructor: '讲师', originalPrice: 12000, salePrice: 9900, status: 'published', createdAt: '2026-12-01T00:00:00.000Z' })
    expect(summary).toEqual({ id: 'c1', title: '课程', type: 'video', cover: '/api/files/file-1', summary: '简介', instructor: '讲师', originalPrice: 12000, salePrice: 9900, status: 'published', createdAt: '2026-12-01T00:00:00.000Z' })
    expect(summary).not.toHaveProperty('chapters')
  })
})
