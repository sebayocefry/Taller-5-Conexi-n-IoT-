import type { SensorReading } from './types'
import { READING_INTERVAL_MS, TEMPERATURE_SCALE } from './sensor-config'

export const readingIntervalMs = READING_INTERVAL_MS
export const previewTemperatureScale = TEMPERATURE_SCALE

const previewTime = Date.parse('2026-12-01T15:45:00.000Z')
const waterLevels = [0, 1, 2, 3, 4, 3, 2, 3]

export const previewHistory: SensorReading[] = Array.from({ length: 100 }, (_, index) => {
  const intervalsAgo = 99 - index
  const wave = Math.sin(intervalsAgo / 9)

  return {
    _id: `demo-${index + 1}`,
    deviceId: 'esp32-demo',
    temperatura: Math.round((24.8 - intervalsAgo * 0.018 + wave * 0.65) * 10) / 10,
    humedad: Math.round((58 + intervalsAgo * 0.06 - wave * 2.5) * 10) / 10,
    nivelAgua: waterLevels[Math.floor(index / 13) % waterLevels.length] ?? 3,
    receivedAt: new Date(previewTime - intervalsAgo * readingIntervalMs).toISOString(),
    __v: 0,
  }
})

export interface EnvironmentalEstimate {
  minutesAhead: 10 | 20 | 30
  temperature: number | null
  humidity: number | null
}

export const previewEstimates: EnvironmentalEstimate[] = [
  { minutesAhead: 10, temperature: 25.1, humidity: 57 },
  { minutesAhead: 20, temperature: 25.4, humidity: 56 },
  { minutesAhead: 30, temperature: 25.6, humidity: 55 },
]
