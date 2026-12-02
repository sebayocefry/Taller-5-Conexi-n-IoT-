import { prepareHistory, type HistoryPoint, type ProjectionPoint } from './evolution-history'
import { previewHistory, readingIntervalMs, type EnvironmentalEstimate } from './evolution-preview'
import { HOUR_MS as hourMs, hourStart } from './analytics-hours'
import type { AnalyticsSummary, HourlyAverage } from './types'

const minuteMs = 60_000
const { observations } = prepareHistory(previewHistory, readingIntervalMs)
const first = observations[0]!
const last = observations.at(-1)!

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
