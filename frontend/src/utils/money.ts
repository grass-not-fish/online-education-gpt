/** 将以元表示的金额安全转换为整数分。 */
export const money = (value: number): number => {
  if (!Number.isFinite(value) || value < 0) {
    throw new Error('金额必须是非负有限数值')
  }

  // 拆分科学计数法后移动两位，规避 10.075 * 100 的浮点误差。
  const [coefficient, exponent = '0'] = value.toString().toLowerCase().split('e')
  // 转换结果必须是可安全持久化和计算的整数分。
  const cents = Math.round(Number(`${coefficient}e${Number(exponent) + 2}`))

  if (!Number.isSafeInteger(cents)) {
    throw new Error('金额超出安全范围')
  }

  return cents
}

/** 过滤金额输入，只保留一个小数点和最多两位小数。 */
export const sanitizeMoneyInput = (value: string): string => {
  const filtered = value.replace(/[^\d.]/g, '')
  const dotIndex = filtered.indexOf('.')
  if (dotIndex < 0) return filtered

  const integerPart = filtered.slice(0, dotIndex)
  const decimalPart = filtered
    .slice(dotIndex + 1)
    .replaceAll('.', '')
    .slice(0, 2)
  return `${integerPart}.${decimalPart}`
}

/** 将经过表单校验的元金额字符串转换为整数分。 */
export const parseMoneyInput = (value: string): number => {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error('请输入最多两位小数的金额')
  }
  return money(Number(value))
}
