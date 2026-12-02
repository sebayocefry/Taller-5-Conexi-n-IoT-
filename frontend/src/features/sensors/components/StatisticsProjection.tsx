import { lazy, Suspense, useId } from 'react'
import { getHistoryAxis, historyDateFormat, prepareHistory } from '../evolution-history'
import { mergeProjectionPoints, projectionMessages } from '../projection-view'
import { HISTORY_LIMIT, READING_INTERVAL_MS } from '../sensor-config'
import type { ProjectionState, SensorHistory } from '../types'
import HistoryNotice from './HistoryNotice'

const HistoryAreaChart = lazy(() => import('./HistoryAreaChart'))

export default function StatisticsProjection({ history, projection }: {
  history: SensorHistory
  projection: ProjectionState
}) {
  const syncId = useId()
  const { points, observations } = prepareHistory(history.readings ?? [], READING_INTERVAL_MS)
  const first = observations[0]
  const last = observations.at(-1)
  const forecast = projection.status === 'available' ? projection.data : null
  const projectionStart = forecast ? Date.parse(forecast.referenciaAt) : undefined
  const chartPoints = forecast ? mergeProjectionPoints(points, forecast) : points
  const start = chartPoints[0]?.time ?? 0
  const { domain, ticks } = getHistoryAxis(start, chartPoints.at(-1)?.time ?? start)

  return (
    <section className="statistics-section">
      <header className="statistics-heading">
        <h2>Comportamiento y proyección</h2>
        {projection.status === 'available'
          ? <p>Referencia de la proyección · {historyDateFormat.format(Date.parse(projection.data.referenciaAt))}</p>
          : <p role="status">{projectionMessages[projection.status]}</p>}
        <p>Hasta las últimas {HISTORY_LIMIT} mediciones{first && last && (
          <> · {observations.length} {observations.length === 1 ? 'recibida' : 'recibidas'} · {historyDateFormat.format(first.time)}
            {first.time !== last.time && <> – {historyDateFormat.format(last.time)}</>}
          </>
        )}</p>
      </header>
      <HistoryNotice {...history} />
      {forecast && (
        <ul className="statistics-projection__legend" aria-label="Leyenda de los gráficos">
          <li>Mediciones registradas</li>
          <li>Estimaciones</li>
        </ul>
      )}
      {chartPoints.length > 0 && (
        <div className="statistics-projection__charts">
          <Suspense fallback={<p>Cargando gráficos…</p>}>
            <HistoryAreaChart metric="temperature" points={chartPoints} domain={domain} ticks={ticks} syncId={syncId}
              projectionStart={projectionStart} />
            <HistoryAreaChart metric="humidity" points={chartPoints} domain={domain} ticks={ticks} syncId={syncId}
              projectionStart={projectionStart} />
          </Suspense>
        </div>
      )}
    </section>
  )
}
