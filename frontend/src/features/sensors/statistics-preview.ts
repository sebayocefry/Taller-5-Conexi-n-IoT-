import { prepareHistory, type HistoryPoint } from './evolution-history'
import { previewHistory, readingIntervalMs, type EnvironmentalEstimate } from './evolution-preview'

export interface AnalyticsSummary {
  deviceId: string
  totalLecturas: number
  temperaturaPromedio: number | null
  temperaturaMaxima: number | null
  temperaturaMinima: number | null
  humedadPromedio: number | null
  humedadMaxima: number | null
  humedadMinima: number | null
}

export interface HourlyAverage {
  hora: string
  totalLecturas: number
  temperaturaPromedio: number | null
  humedadPromedio: number | null
}

export interface HistoryPeriod {
  start: number
  end: number
}

export interface ProjectionPoint extends HistoryPoint {
  estimatedTemperature?: number | null
  estimatedHumidity?: number | null
}

export const hourMs = 3_600_000
const minuteMs = 60_000
const { observations } = prepareHistory(previewHistory, readingIntervalMs)
const first = observations[0]!
const last = observations.at(-1)!

function hourStart(time: number) {
  return Math.floor(time / hourMs) * hourMs
}

const archiveStart = hourStart(last.time) - 7 * hourMs
const missingHour = archiveStart + 3 * hourMs
const archive: HistoryPoint[] = []

for (let time = archiveStart; time < first.time; time += readingIntervalMs) {
  if (hourStart(time) === missingHour) continue
  const hoursAgo = (first.time - time) / hourMs
  archive.push({
    time,
    temperature: Number((first.temperature! - 3.5 * Math.sin(hoursAgo / 4)).toFixed(1)),
    humidity: Number((first.humidity! + 13 * Math.sin(hoursAgo / 4)).toFixed(1)),
    waterLevel: null,
  })
}

archive.push(...observations)
export const previewStatisticsPeriod = { start: archiveStart, end: last.time }

function simulatedStats(readings: readonly HistoryPoint[], metric: 'temperature' | 'humidity') {
  const values = readings.flatMap((point) => point[metric] === null ? [] : [point[metric]])
  return {
    average: values.length > 0
      ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null,
    max: values.length > 0 ? Math.max(...values) : null,
    min: values.length > 0 ? Math.min(...values) : null,
  }
}

const temperature = simulatedStats(archive, 'temperature')
const humidity = simulatedStats(archive, 'humidity')

export const previewSummary: AnalyticsSummary = {
  deviceId: previewHistory[0]!.deviceId,
  totalLecturas: archive.length,
  temperaturaPromedio: temperature.average,
  temperaturaMaxima: temperature.max,
  temperaturaMinima: temperature.min,
  humedadPromedio: humidity.average,
  humedadMaxima: humidity.max,
  humedadMinima: humidity.min,
}

const archiveByHour = new Map<number, HistoryPoint[]>()
for (const point of archive) {
  const hour = hourStart(point.time)
  const bucket = archiveByHour.get(hour)
  if (bucket) bucket.push(point)
  else archiveByHour.set(hour, [point])
}

export const previewHourlyAverages: HourlyAverage[] = [...archiveByHour].map(([hour, readings]) => ({
  hora: new Date(hour).toISOString(),
  totalLecturas: readings.length,
  temperaturaPromedio: simulatedStats(readings, 'temperature').average,
  humedadPromedio: simulatedStats(readings, 'humidity').average,
}))

export function prepareHourlySlots(averages: readonly HourlyAverage[], period: HistoryPeriod) {
  if (!Number.isFinite(period.start) || !Number.isFinite(period.end) || period.start > period.end) return []

  const byHour = new Map<number, HourlyAverage>()
  for (const row of averages) {
    const time = Date.parse(row.hora)
    if (Number.isFinite(time) && Number.isInteger(row.totalLecturas) && row.totalLecturas > 0) {
      byHour.set(hourStart(time), row)
    }
  }

  const slots = []
  for (let time = hourStart(period.start); time <= period.end; time += hourMs) {
    slots.push({
      time,
      average: byHour.get(time),
      partial: time < period.start || time + hourMs > period.end,
    })
  }
  return slots
}

export function appendEstimates(
  history: readonly HistoryPoint[],
  boundary: number,
  estimates: readonly EnvironmentalEstimate[],
): ProjectionPoint[] {
  const future = ([10, 20, 30] as const).map((minutes) => {
    const slot = estimates.find((item) => item.minutesAhead === minutes)
    const temperature = slot?.temperature
    const humidity = slot?.humidity

    return {
      time: boundary + minutes * minuteMs,
      waterLevel: null,
      temperature: null,
      humidity: null,
      estimatedTemperature: typeof temperature === 'number' && Number.isFinite(temperature) ? temperature : null,
      estimatedHumidity: typeof humidity === 'number' && Number.isFinite(humidity) && humidity >= 0 && humidity <= 100
        ? humidity : null,
    }
  })
  return [...history, ...future]
}
