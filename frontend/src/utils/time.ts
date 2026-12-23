import type { TimedState } from '@/types/promotion'

/** 将字符串或 Date 规范化为有效日期副本。 */
const parseDate = (value: string | Date): Date => {
  // Date 输入也复制，防止后续逻辑意外持有调用方对象。
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new Error('无效日期')
  }
  return date
}

/** 根据开始、结束和当前时间计算活动生命周期状态。 */
export const getTimedState = (
  startAt: string,
  endAt: string,
  now: Date = new Date(),
): TimedState => {
  // 比较统一使用毫秒时间戳，不修改持久化的原始日期字符串。
  const start = parseDate(startAt).getTime()
  // 结束时间采用左闭右开区间的右边界。
  const end = parseDate(endAt).getTime()
  // now 参数允许测试和业务流程注入确定时间。
  const current = parseDate(now).getTime()

  if (end <= start) {
    throw new Error('活动结束时间必须晚于开始时间')
  }
  if (current < start) return 'upcoming'
  if (current >= end) return 'ended'
  return 'active'
}

/** 固定使用上海时区的日期格式化器，避免受运行环境时区影响。 */
const shanghaiFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** 将日期格式化为 Asia/Shanghai 下的 YYYY-MM-DD HH:mm。 */
export const formatShanghaiTime = (value: string | Date): string => {
  // formatToParts 避免依赖不同浏览器的本地化分隔符。
  const parts = Object.fromEntries(
    shanghaiFormatter
      .formatToParts(parseDate(value))
      .filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )

  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`
}

/** 将持久化时间转换为 datetime-local 可接受的上海本地时间。 */
export const toShanghaiDateTimeLocal = (value: string | Date): string =>
  formatShanghaiTime(value).replace(' ', 'T')

/** 将上海 datetime-local 输入转换为不依赖浏览器本地时区的 ISO 时间。 */
export const fromShanghaiDateTimeLocal = (value: string): string => {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new Error('活动时间无效')
  }
  return parseDate(`${value}:00+08:00`).toISOString()
}
