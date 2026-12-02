import { useCallback, useSyncExternalStore } from 'react'
import { config } from '../../../shared/config/env'
import { obtenerProyecciones } from '../api/analytics.service'
import { HEARTBEAT_TTL_MS } from '../sensor-config'
import type { DeviceStatus, ProjectionState } from '../types'
import { useAnalyticsPoll } from './useAnalytics'

function useFreshness(timestamp: string | undefined, maxAge: number) {
  const time = timestamp ? Date.parse(timestamp) : NaN
  const subscribe = useCallback((notify: () => void) => {
    const now = Date.now()
    const expiration = time + maxAge
    if (!Number.isFinite(expiration) || expiration <= now) return () => {}

    let startTimer: ReturnType<typeof setTimeout> | undefined
    if (time > now && time - now < maxAge) startTimer = setTimeout(notify, time - now)
    if (time - now >= maxAge) return () => {}

    const expiryTimer = setTimeout(notify, expiration - now)
    return () => {
      clearTimeout(startTimer)
      clearTimeout(expiryTimer)
    }
  }, [time, maxAge])

  return useSyncExternalStore(subscribe, () => {
    const age = Date.now() - time
    return age >= 0 && age < maxAge
  }, () => false)
}

export function useProjections(
  deviceId: string,
  status: DeviceStatus['status'] | 'UNKNOWN',
  receivedAt: string | undefined,
  loading: boolean,
): ProjectionState {
  const readingFresh = useFreshness(receivedAt, Math.min(HEARTBEAT_TTL_MS, config.projectionMaxAgeMs))
  const result = useAnalyticsPoll(deviceId, status === 'ONLINE' && readingFresh,
    (signal) => obtenerProyecciones(deviceId, signal))
  const projectionFresh = useFreshness(result.data?.referenciaAt ?? undefined, config.projectionMaxAgeMs)

  if (loading) return { status: 'loading' }
  if (status === 'OFFLINE') return { status: 'offline' }
  if (status === 'UNKNOWN') return { status: 'unknown' }
  if (!receivedAt) return { status: 'no-readings' }
  if (!readingFresh) return { status: 'stale' }
  if (result.error) return { status: 'error' }
  if (!result.data) return { status: 'loading' }
  if (result.data.estado === 'DATOS_INSUFICIENTES') return { status: 'insufficient' }
  if (!projectionFresh) return { status: 'stale' }
  if (result.data.proyecciones.every(({ temperatura, humedad }) => temperatura === null && humedad === null)) {
    return { status: 'unavailable' }
  }
  return { status: 'available', data: result.data }
}
