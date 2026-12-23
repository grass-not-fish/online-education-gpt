import { describe, expect, it } from 'vitest'

import { createId } from '@/utils/id'
import { money } from '@/utils/money'
import {
  formatShanghaiTime,
  fromShanghaiDateTimeLocal,
  getTimedState,
  toShanghaiDateTimeLocal,
} from '@/utils/time'

describe('time utilities', () => {
  const startAt = '2026-11-06T02:00:00.000Z'
  const endAt = '2026-11-06T04:00:00.000Z'

  it.each([
    ['2026-11-06T01:59:59.999Z', 'upcoming'],
    [startAt, 'active'],
    [endAt, 'ended'],
  ] as const)('classifies %s as %s without mutating stored dates', (now, expected) => {
    expect(getTimedState(startAt, endAt, new Date(now))).toBe(expected)
    expect(startAt).toBe('2026-11-06T02:00:00.000Z')
    expect(endAt).toBe('2026-11-06T04:00:00.000Z')
  })

  it('formats dates in Asia/Shanghai regardless of host timezone', () => {
    expect(formatShanghaiTime('2026-11-06T02:03:00.000Z')).toBe('2026-11-06 10:03')
  })

  it('round-trips ISO activity time through a Shanghai datetime-local field', () => {
    const local = toShanghaiDateTimeLocal('2026-12-02T00:00:00.000Z')

    expect(local).toBe('2026-12-02T08:00')
    expect(fromShanghaiDateTimeLocal(local)).toBe('2026-12-02T00:00:00.000Z')
  })

  it('rejects invalid activity ranges and invalid date input', () => {
    expect(() => getTimedState(endAt, startAt)).toThrow('活动结束时间必须晚于开始时间')
    expect(() => formatShanghaiTime('not-a-date')).toThrow('无效日期')
  })
})

describe('foundation utilities', () => {
  it('rounds currency values to integer cents', () => {
    expect(money(19.995)).toBe(2000)
    expect(money(10.075)).toBe(1008)
    expect(money(0.1 + 0.2)).toBe(30)
  })

  it('rejects negative or non-finite currency values', () => {
    expect(() => money(-0.01)).toThrow('金额必须是非负有限数值')
    expect(() => money(Number.NaN)).toThrow('金额必须是非负有限数值')
    expect(() => money(Number.MAX_VALUE)).toThrow('金额超出安全范围')
  })

  it('creates collision-resistant IDs with the requested prefix', () => {
    const ids = new Set(Array.from({ length: 100 }, () => createId('course')))

    expect(ids.size).toBe(100)
    expect([...ids].every((id) => /^course_[a-z0-9-]+$/.test(id))).toBe(true)
  })
})
