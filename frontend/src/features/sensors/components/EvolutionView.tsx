import { lazy, Suspense, useId } from 'react'
import { getHistoryAxis, historyDateFormat, prepareHistory } from '../evolution-history'
import { HISTORY_LIMIT, READING_INTERVAL_MS } from '../sensor-config'
import type { ProjectionState, SensorHistory, SensorReading } from '../types'
import EnvironmentalEstimates from './EnvironmentalEstimates'
import HistoryNotice from './HistoryNotice'
import WaterHistoryTimeline from './WaterHistoryTimeline'
import './EvolutionView.css'

const HistoryAreaChart = lazy(() => import('./HistoryAreaChart'))

export default function EvolutionView({ history, reading, projection }: {
  history: SensorHistory
  reading: SensorReading | null
  projection: ProjectionState
}) {
  const syncId = useId()
  const { observations, points, water } = prepareHistory(history.readings ?? [], READING_INTERVAL_MS)
  const first = observations[0]
  const last = observations.at(-1)

  const start = first?.time ?? 0
  const end = last?.time ?? start
  const { domain, ticks } = getHistoryAxis(start, end)

  return (
    <div className="evolution">
      <EnvironmentalEstimates current={reading} projection={projection} />
      <section className="evolution-section evolution-section--history">
        <header className="evolution-heading">
          <h2>Histórico de mediciones</h2>
          <p>Hasta las últimas {HISTORY_LIMIT} mediciones{first && last && (
            <> · {observations.length} {observations.length === 1 ? 'recibida' : 'recibidas'} · {historyDateFormat.format(first.time)}
              {first.time !== last.time && <> – {historyDateFormat.format(last.time)}</>}
            </>
          )}</p>
        </header>
        <HistoryNotice {...history} />
        {first && last && (
          <div className="evolution-history">
            <Suspense fallback={<p className="evolution-series__empty">Cargando gráficos…</p>}>
              <HistoryAreaChart metric="temperature" points={points} domain={domain} ticks={ticks} syncId={syncId} />
              <HistoryAreaChart metric="humidity" points={points} domain={domain} ticks={ticks} syncId={syncId} />
            </Suspense>
            <WaterHistoryTimeline segments={water} first={first} last={last} ticks={ticks} />
          </div>
        )}
      </section>
    </div>
  )
}
