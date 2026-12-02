import { useEffect, useState } from 'react'
import { obtenerEstadoDispositivo, obtenerHistorial, obtenerUltimaMedicion } from '../api/sensors.service'
import { READING_INTERVAL_MS } from '../sensor-config'
import type { DeviceStatus, SensorHistory, SensorReading } from '../types'

interface MonitoringState {
  deviceId: string
  reading: SensorReading | null
  status: DeviceStatus['status'] | 'UNKNOWN'
  readingError: boolean
  statusError: boolean
  history: SensorHistory
}

const initialHistory: SensorHistory = { readings: null, error: false }

export function useLatestReading(deviceId: string) {
  const [state, setState] = useState<MonitoringState | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function refresh() {
      const [reading, status, history] = await Promise.allSettled([
        obtenerUltimaMedicion(deviceId, signal),
        obtenerEstadoDispositivo(deviceId, signal),
        obtenerHistorial(deviceId, signal),
      ])
      if (signal.aborted) return

      setState((previous) => {
        const sameDevice = previous?.deviceId === deviceId ? previous : null
        return {
          deviceId,
          reading: reading.status === 'fulfilled' ? reading.value : sameDevice?.reading ?? null,
          status: status.status === 'fulfilled' ? status.value.status : 'UNKNOWN',
          readingError: reading.status === 'rejected',
          statusError: status.status === 'rejected',
          history: {
            readings: history.status === 'fulfilled' ? history.value : sameDevice?.history.readings ?? null,
            error: history.status === 'rejected',
          },
        }
      })
      timer = setTimeout(refresh, READING_INTERVAL_MS)
    }

    // Let StrictMode clean up its initial effect before it starts a request.
    let timer = setTimeout(refresh, 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [deviceId])

  const current = state?.deviceId === deviceId ? state : null
  return {
    reading: current?.reading ?? null,
    status: current?.status ?? 'UNKNOWN',
    readingError: current?.readingError ?? false,
    statusError: current?.statusError ?? false,
    history: current?.history ?? initialHistory,
    loading: current === null,
  }
}
