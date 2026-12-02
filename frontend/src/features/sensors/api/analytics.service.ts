import { HttpError, httpGet } from '../../../shared/api/http'
import { HOUR_MS } from '../analytics-hours'
import { PROJECTION_HORIZONS } from '../sensor-config'
import type { AnalyticsSummary, EstimatedValues, HistoryPeriod, HourlyAnalytics, HourlyAverage, ProjectionEstimate, ProjectionResponse } from '../types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isMetric(value: unknown, humidity = false): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value)
    && (!humidity || (value >= 0 && value <= 100)))
}

type AverageFields = Pick<AnalyticsSummary, 'totalLecturas' | 'temperaturaPromedio' | 'humedadPromedio'>

function isAverage(value: Record<string, unknown>): value is Record<string, unknown> & AverageFields {
  return typeof value.totalLecturas === 'number'
    && Number.isSafeInteger(value.totalLecturas) && value.totalLecturas >= 0
    && isMetric(value.temperaturaPromedio) && isMetric(value.humedadPromedio, true)
}

function isHourlyAverage(value: unknown): value is HourlyAverage {
  if (!isRecord(value) || !isAverage(value)) return false
  if (value.hora === null) return true
  if (typeof value.hora !== 'string') return false

  const time = Date.parse(value.hora)
  return Number.isFinite(time) && time % HOUR_MS === 0 && new Date(time).toISOString() === value.hora
}

export async function obtenerResumen(deviceId: string, signal: AbortSignal): Promise<AnalyticsSummary | null> {
  try {
    const value = await httpGet<unknown>('/analytics/summary', { deviceId }, signal)
    if (!isRecord(value) || value.deviceId !== deviceId || !isAverage(value)
      || !isMetric(value.temperaturaMinima) || !isMetric(value.temperaturaMaxima)
      || !isMetric(value.humedadMinima, true) || !isMetric(value.humedadMaxima, true)) {
      throw new Error('La API devolvió un resumen inválido')
    }
    return {
      deviceId,
      totalLecturas: value.totalLecturas,
      temperaturaPromedio: value.temperaturaPromedio,
      temperaturaMinima: value.temperaturaMinima,
      temperaturaMaxima: value.temperaturaMaxima,
      humedadPromedio: value.humedadPromedio,
      humedadMinima: value.humedadMinima,
      humedadMaxima: value.humedadMaxima,
    }
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null
    throw error
  }
}

export async function obtenerPromediosHora(
  deviceId: string,
  period: HistoryPeriod,
  signal: AbortSignal,
): Promise<HourlyAnalytics> {
  const { start, end } = period
  const value = await httpGet<unknown>('/analytics/promedios-hora', {
    deviceId,
    from: new Date(start).toISOString(),
    to: new Date(end).toISOString(),
  }, signal)

  if (!Array.isArray(value) || !value.every(isHourlyAverage)) {
    throw new Error('La API devolvió promedios horarios inválidos')
  }
  return { period, averages: value }
}

function isTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString() === value
}

function isEstimate(value: unknown): value is EstimatedValues {
  return isRecord(value) && isMetric(value.temperatura) && isMetric(value.humedad, true)
}

export async function obtenerProyecciones(deviceId: string, signal: AbortSignal): Promise<ProjectionResponse> {
  const value = await httpGet<unknown>('/analytics/tendencias', { deviceId }, signal)
  const invalid = () => new Error('La API devolvió proyecciones inválidas')
  if (!isRecord(value) || value.deviceId !== deviceId || !Array.isArray(value.proyecciones)) throw invalid()

  const { estado, referenciaAt, origenAt, estimacionEnReferencia, proyecciones: items } = value
  if (estado === 'DATOS_INSUFICIENTES' && (referenciaAt === null || isTimestamp(referenciaAt))
    && origenAt === null && estimacionEnReferencia === null && value.proyecciones.length === 0) {
    return { estado, referenciaAt }
  }

  if (estado !== 'OK' || !isTimestamp(referenciaAt) || !isTimestamp(origenAt) || origenAt >= referenciaAt
    || !isEstimate(estimacionEnReferencia) || value.proyecciones.length !== PROJECTION_HORIZONS.length) {
    throw invalid()
  }
  const referenceTime = Date.parse(referenciaAt)
  const proyecciones = PROJECTION_HORIZONS.map((minutos): ProjectionEstimate => {
    const point: unknown = items.find((item) => isRecord(item) && item.minutos === minutos)
    if (!isRecord(point)) throw invalid()
    const { fecha } = point
    if (!isTimestamp(fecha) || Date.parse(fecha) !== referenceTime + minutos * 60_000 || !isEstimate(point)) {
      throw invalid()
    }
    return { minutos, fecha, temperatura: point.temperatura, humedad: point.humedad }
  })
  return { estado, referenciaAt, origenAt, estimacionEnReferencia, proyecciones }
}
