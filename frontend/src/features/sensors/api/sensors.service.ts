import { HttpError, httpGet } from '../../../shared/api/http'
import { HISTORY_LIMIT } from '../sensor-config'
import type { DeviceStatus, SensorReading } from '../types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value)) return false
  const date = new Date(value)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.slice(0, 10)
}

function parseReading(value: unknown, deviceId: string): SensorReading {
  if (!isRecord(value) || value.deviceId !== deviceId || !isTimestamp(value.receivedAt)
    || typeof value.temperatura !== 'number' || !Number.isFinite(value.temperatura)
    || typeof value.humedad !== 'number' || !Number.isFinite(value.humedad) || value.humedad < 0 || value.humedad > 100
    || typeof value.nivelAgua !== 'number' || !Number.isInteger(value.nivelAgua) || value.nivelAgua < 0 || value.nivelAgua > 4) {
    throw new Error('La API devolvió una medición inválida')
  }

  return {
    deviceId,
    receivedAt: value.receivedAt,
    temperatura: value.temperatura,
    humedad: value.humedad,
    nivelAgua: value.nivelAgua,
    ...(typeof value._id === 'string' ? { _id: value._id } : {}),
    ...(typeof value.__v === 'number' ? { __v: value.__v } : {}),
  }
}

export async function obtenerUltimaMedicion(deviceId: string, signal?: AbortSignal) {
  try {
    const value = await httpGet<unknown>('/sensor-data/latest', { deviceId }, signal)
    return parseReading(value, deviceId)
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null
    throw error
  }
}

export async function obtenerEstadoDispositivo(deviceId: string, signal?: AbortSignal): Promise<DeviceStatus> {
  const value = await httpGet<unknown>('/sensor-data/status', { deviceId }, signal)
  if (!isRecord(value) || value.deviceId !== deviceId || !isTimestamp(value.checkedAt)
    || (value.status !== 'ONLINE' && value.status !== 'OFFLINE')) {
    throw new Error('La API devolvió un estado inválido')
  }
  return { deviceId, status: value.status, checkedAt: value.checkedAt }
}

export async function obtenerHistorial(deviceId: string, signal?: AbortSignal) {
  const value = await httpGet<unknown>('/sensor-data/history', { deviceId, limit: String(HISTORY_LIMIT) }, signal)
  if (!Array.isArray(value)) throw new Error('La API devolvió un histórico inválido')

  const byTime = new Map<number, SensorReading>()
  const ids = new Set<string>()
  for (const entry of value) {
    const reading = parseReading(entry, deviceId)
    const time = Date.parse(reading.receivedAt)
    if (byTime.has(time) || (reading._id && ids.has(reading._id))) continue
    byTime.set(time, reading)
    if (reading._id) ids.add(reading._id)
  }
  return [...byTime.entries()].sort(([a], [b]) => a - b).slice(-HISTORY_LIMIT).map(([, reading]) => reading)
}
