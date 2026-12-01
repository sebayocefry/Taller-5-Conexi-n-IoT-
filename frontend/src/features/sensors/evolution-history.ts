import type { SensorReading } from './types'

export interface HistoryPoint {
  time: number
  temperature: number | null
  humidity: number | null
  waterLevel: number | null
}

export interface WaterSegment {
  start: number
  end: number
  level: number | null
}

export const historyTimeFormat = new Intl.DateTimeFormat('es-CL', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

export const historyDateFormat = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'short',
  timeStyle: 'medium',
  hourCycle: 'h23',
})

export const historyValueFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 })

export function prepareHistory(readings: readonly SensorReading[], expectedIntervalMs: number) {
  const byTime = new Map<number, HistoryPoint>()

  for (const reading of readings) {
    const time = Date.parse(reading.receivedAt)
    if (!Number.isFinite(time)) continue

    byTime.set(time, {
      time,
      temperature: Number.isFinite(reading.temperatura) ? reading.temperatura : null,
      humidity: Number.isFinite(reading.humedad) && reading.humedad >= 0 && reading.humedad <= 100
        ? reading.humedad : null,
      waterLevel: Number.isInteger(reading.nivelAgua) && reading.nivelAgua >= 0 && reading.nivelAgua <= 4
        ? reading.nivelAgua : null,
    })
  }

  const observations = [...byTime.values()].sort((a, b) => a.time - b.time)
  const points: HistoryPoint[] = []
  const water: WaterSegment[] = []

  for (const [index, point] of observations.entries()) {
    points.push(point)
    const next = observations[index + 1]
    if (!next) break

    // Allow small variations in sampling time while marking missed readings.
    const hasGap = next.time - point.time > expectedIntervalMs * 1.5
    if (hasGap) {
      points.push({
        time: point.time + Math.floor((next.time - point.time) / 2),
        temperature: null,
        humidity: null,
        waterLevel: null,
      })
    }

    const level = hasGap ? null : point.waterLevel
    const previousSegment = water.at(-1)
    if (previousSegment?.level === level) {
      previousSegment.end = next.time
    } else {
      water.push({ start: point.time, end: next.time, level })
    }
  }

  return { observations, points, water }
}
