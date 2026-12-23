/** 生成带业务前缀的碰撞抵抗型本地 ID。 */
export const createId = (prefix: string): string => {
  // 前缀只保留可用于存储键和 URL 的小写安全字符。
  const normalizedPrefix = prefix.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-')
  if (!normalizedPrefix) {
    throw new Error('ID 前缀不能为空')
  }

  // 优先使用浏览器 UUID；旧环境回退到时间戳与随机数组合。
  const uniquePart = globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
  return `${normalizedPrefix}_${uniquePart}`
}
