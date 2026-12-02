import { useEffect, useEffectEvent, useState } from 'react'
import { getHourlyPeriod } from '../analytics-hours'
import { obtenerPromediosHora, obtenerResumen } from '../api/analytics.service'

const ANALYTICS_INTERVAL_MS = 60_000

interface AnalyticsResult<T> {
  data?: T
  error: boolean
}

export function useAnalyticsPoll<T>(deviceId: string, enabled: boolean, load: (signal: AbortSignal) => Promise<T>) {
  const [result, setResult] = useState<(AnalyticsResult<T> & { deviceId: string }) | null>(null)
  const request = useEffectEvent(load)

  useEffect(() => {
    if (!enabled) return

    const controller = new AbortController()
    const { signal } = controller

    async function refresh() {
      try {
        const data = await request(signal)
        if (!signal.aborted) setResult({ deviceId, data, error: false })
      } catch {
        if (!signal.aborted) {
          setResult((previous) => ({
            deviceId,
            data: previous?.deviceId === deviceId ? previous.data : undefined,
            error: true,
          }))
        }
      } finally {
        if (!signal.aborted) timer = setTimeout(refresh, ANALYTICS_INTERVAL_MS)
      }
    }

    let timer = setTimeout(refresh, 0)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [deviceId, enabled])

  return result?.deviceId === deviceId ? result : { data: undefined, error: false }
}

export function useAnalytics(deviceId: string, enabled: boolean, receivedAt: string | undefined) {
  const period = getHourlyPeriod(receivedAt)
  const summary = useAnalyticsPoll(deviceId, enabled, (signal) => obtenerResumen(deviceId, signal))
  const hourly = useAnalyticsPoll(deviceId, enabled && period !== null, async (signal) =>
    period ? obtenerPromediosHora(deviceId, period, signal) : undefined)

  return { summary, hourly, hasHourlyReference: period !== null }
}
