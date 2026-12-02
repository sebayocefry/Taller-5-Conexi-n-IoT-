import type { HistoryPeriod, HourlyAverage } from './types'

export const HOUR_MS = 3_600_000
const HOURLY_WINDOW_SIZE = 8

export function hourStart(time: number) {
  return Math.floor(time / HOUR_MS) * HOUR_MS
}

export function getHourlyPeriod(receivedAt: string | undefined): HistoryPeriod | null {
  const end = receivedAt ? Date.parse(receivedAt) : NaN
  if (!Number.isFinite(end)) return null
  return { start: hourStart(end) - (HOURLY_WINDOW_SIZE - 1) * HOUR_MS, end }
}

export function prepareHourlySlots(averages: readonly HourlyAverage[], period: HistoryPeriod) {
  const byHour = new Map<number, HourlyAverage>()
  for (const row of averages) {
    const time = row.hora === null ? NaN : Date.parse(row.hora)
    if (Number.isFinite(time) && row.totalLecturas > 0) byHour.set(time, row)
  }

  const slots = []
  for (let time = hourStart(period.start); time <= period.end; time += HOUR_MS) {
    slots.push({
      time,
      average: byHour.get(time),
      partial: time < period.start || time + HOUR_MS - 1 > period.end,
    })
  }
  return slots
}
