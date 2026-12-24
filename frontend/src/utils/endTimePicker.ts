import { toShanghaiDateTimeLocal } from '@/utils/time'

const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`

export const disabledStartDate = (date: Date, now: Date = new Date()) =>
  dateKey(date) < toShanghaiDateTimeLocal(now).slice(0, 10)

export const startTimePickerLimits = (start: () => string, now: () => Date = () => new Date()) => {
  const current = () => toShanghaiDateTimeLocal(now())
  const todaySelected = () => !start() || start().slice(0, 10) === current().slice(0, 10)
  return {
    disabledDate: (date: Date) => disabledStartDate(date, now()),
    disabledHours: () => todaySelected()
      ? Array.from({ length: Number(current().slice(11, 13)) }, (_, hour) => hour)
      : [],
    disabledMinutes: (hour: number) => todaySelected() && hour === Number(current().slice(11, 13))
      ? Array.from({ length: Number(current().slice(14, 16)) + 1 }, (_, minute) => minute)
      : [],
  }
}

export const endTimePickerLimits = (start: () => string, end: () => string) => {
  const startDay = () => start().slice(0, 10)
  const selectedDay = () => (end() || start()).slice(0, 10)
  const sameDay = () => Boolean(startDay()) && selectedDay() === startDay()

  return {
    disabledDate: (date: Date) => Boolean(startDay()) && dateKey(date) < startDay(),
    disabledHours: () => sameDay()
      ? Array.from({ length: Number(start().slice(11, 13)) }, (_, hour) => hour)
      : [],
    disabledMinutes: (hour: number) => sameDay() && hour === Number(start().slice(11, 13))
      ? Array.from({ length: Number(start().slice(14, 16)) + 1 }, (_, minute) => minute)
      : [],
  }
}
