import type { AvailableProjections, ProjectionState } from './types'
import type { HistoryPoint, ProjectionPoint } from './evolution-history'

export const projectionMessages: Record<Exclude<ProjectionState['status'], 'available'>, string> = {
  loading: 'Cargando estimaciones…',
  offline: 'Estimaciones no disponibles mientras el ESP32 está desconectado.',
  unknown: 'Estimaciones no disponibles mientras no se confirme la conexión del ESP32.',
  'no-readings': 'Sin lecturas disponibles para generar estimaciones.',
  stale: 'Estimaciones no disponibles sin mediciones y una referencia recientes.',
  insufficient: 'Datos insuficientes para generar estimaciones.',
  unavailable: 'No hay estimaciones válidas para el periodo consultado.',
  error: 'No se pudieron consultar las estimaciones.',
}

export function mergeProjectionPoints(history: readonly HistoryPoint[], projection: AvailableProjections) {
  const points = new Map<number, ProjectionPoint>(history.map((point) => [point.time, point]))
  for (const { fecha, temperatura, humedad } of [
    { fecha: projection.referenciaAt, ...projection.estimacionEnReferencia },
    ...projection.proyecciones,
  ]) {
    const time = Date.parse(fecha)
    const measured = points.get(time) ?? { time, temperature: null, humidity: null, waterLevel: null }
    points.set(time, { ...measured, estimatedTemperature: temperatura, estimatedHumidity: humedad })
  }
  return [...points.values()].sort((a, b) => a.time - b.time)
}
