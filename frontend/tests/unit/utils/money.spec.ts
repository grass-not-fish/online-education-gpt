import { describe, expect, it } from 'vitest'

import { parseMoneyInput, sanitizeMoneyInput } from '@/utils/money'

describe('money input', () => {
  it('keeps only one decimal point and at most two decimal places', () => {
    expect(sanitizeMoneyInput('12a.3.456')).toBe('12.34')
    expect(sanitizeMoneyInput('1..2')).toBe('1.2')
    expect(sanitizeMoneyInput('99元')).toBe('99')
  })

  it('converts a valid decimal string to integer cents', () => {
    expect(parseMoneyInput('199.90')).toBe(19990)
    expect(parseMoneyInput('0')).toBe(0)
  })

  it.each(['', '.', '10.075'])('rejects invalid money input %s', (value) => {
    expect(() => parseMoneyInput(value)).toThrow('请输入最多两位小数的金额')
  })
})
