import { lazy, Suspense, useId } from 'react'
import { historyDateFormat, prepareHistory } from '../evolution-history'
import { previewEstimates, previewHistory, readingIntervalMs, type EnvironmentalEstimate } from '../evolution-preview'
import type { SensorReading } from '../types'
import EnvironmentalEstimates from './EnvironmentalEstimates'
import WaterHistoryTimeline from './WaterHistoryTimeline'
import './EvolutionView.css'

const HistoryAreaChart = lazy(() => import('./HistoryAreaChart'))

interface EvolutionViewProps {
  readings?: readonly SensorReading[]
  estimates?: readonly EnvironmentalEstimate[]
}

export default function EvolutionView({ readings = previewHistory, estimates = previewEstimates }: EvolutionViewProps) {
  const syncId = useId()
  const { observations, points, water } = prepareHistory(readings, readingIntervalMs)
  const first = observations[0]
  const last = observations.at(-1)

  const start = first?.time ?? 0
  const end = last?.time ?? start
  const domain: [number, number] = start === end
    ? [start - readingIntervalMs / 2, end + readingIntervalMs / 2]
    : [start, end]
  const ticks = [domain[0], Math.round((domain[0] + domain[1]) / 2), domain[1]]

  return (
    <div className="evolution">
      <EnvironmentalEstimates current={last} estimates={estimates} />
      <section className="evolution-section evolution-section--history">
        <header className="evolution-heading">
          <h2>Histórico de mediciones</h2>
          <p>Datos simulados{first && last && (
            <> · {historyDateFormat.format(first.time)}
              {first.time !== last.time && <> – {historyDateFormat.format(last.time)}</>}
            </>
          )}</p>
        </header>
        {first && last ? (
          <div className="evolution-history">
            <Suspense fallback={<p className="evolution-series__empty">Cargando gráficos…</p>}>
              <HistoryAreaChart metric="temperature" points={points} domain={domain} ticks={ticks} syncId={syncId} />
              <HistoryAreaChart metric="humidity" points={points} domain={domain} ticks={ticks} syncId={syncId} />
            </Suspense>
            <WaterHistoryTimeline segments={water} first={first} last={last} ticks={ticks} />
          </div>
        ) : <p className="evolution-series__empty">Sin datos para este periodo.</p>}
      </section>
    </div>
  )
}
