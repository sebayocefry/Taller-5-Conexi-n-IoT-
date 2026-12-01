import { lazy, Suspense, useId } from 'react'
import { historyDateFormat, prepareHistory } from '../evolution-history'
import { readingIntervalMs, type EnvironmentalEstimate } from '../evolution-preview'
import { appendEstimates } from '../statistics-preview'
import type { SensorReading } from '../types'

const HistoryAreaChart = lazy(() => import('./HistoryAreaChart'))

interface StatisticsProjectionProps {
  readings: readonly SensorReading[]
  estimates: readonly EnvironmentalEstimate[]
}

export default function StatisticsProjection({ readings, estimates }: StatisticsProjectionProps) {
  const syncId = useId()
  const { points, observations } = prepareHistory(readings, readingIntervalMs)
  const first = observations[0]
  const last = observations.at(-1)

  return (
    <section className="statistics-section">
      <header className="statistics-heading">
        <h2>Comportamiento y proyección</h2>
        {first && last && (
          <p>Histórico simulado reciente · {historyDateFormat.format(first.time)} a {historyDateFormat.format(last.time)}</p>
        )}
      </header>
      {first && last
        ? <ProjectionCharts points={points} estimates={estimates} start={first.time} boundary={last.time} syncId={syncId} />
        : <p>Sin mediciones que sirvan de referencia para la proyección.</p>}
    </section>
  )
}

function ProjectionCharts({ points, estimates, start, boundary, syncId }: {
  points: ReturnType<typeof prepareHistory>['points']
  estimates: readonly EnvironmentalEstimate[]
  start: number
  boundary: number
  syncId: string
}) {
  const chartPoints = appendEstimates(points, boundary, estimates)
  const hasEstimates = chartPoints.some((point) => point.estimatedTemperature != null || point.estimatedHumidity != null)
  const domain: [number, number] = [
    start === boundary ? start - readingIntervalMs / 2 : start,
    hasEstimates ? boundary + 30 * 60_000 : boundary,
  ]
  const ticks = hasEstimates && start !== boundary
    ? [start, boundary, domain[1]] : [domain[0], domain[1]]
  const visiblePoints = hasEstimates ? chartPoints : points

  return (
    <>
      <ul className="statistics-projection__legend" aria-label="Leyenda de los gráficos">
        <li>Mediciones simuladas</li>
        {hasEstimates && <li>Estimaciones simuladas</li>}
      </ul>
      <div className="statistics-projection__charts">
        <Suspense fallback={<p>Cargando gráficos…</p>}>
          <HistoryAreaChart metric="temperature" points={visiblePoints} domain={domain} ticks={ticks}
            syncId={syncId} projectionStart={boundary} />
          <HistoryAreaChart metric="humidity" points={visiblePoints} domain={domain} ticks={ticks}
            syncId={syncId} projectionStart={boundary} />
        </Suspense>
      </div>
    </>
  )
}
