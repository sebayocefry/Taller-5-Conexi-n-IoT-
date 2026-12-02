import { useId, useState } from 'react'
import { useAnalytics } from '../hooks/useAnalytics'
import type { ProjectionState, SensorHistory, SensorReading } from '../types'
import AnalysisTabs, { type AnalysisView } from './AnalysisTabs'
import EvolutionView from './EvolutionView'
import StatisticsView from './StatisticsView'

export default function AnalysisPanel({ history, deviceId, reading, projection }: {
  history: SensorHistory
  deviceId: string
  reading: SensorReading | null
  projection: ProjectionState
}) {
  const id = useId()
  const [selected, setSelected] = useState<AnalysisView>('evolution')
  const [visitedStatistics, setVisitedStatistics] = useState(false)
  const analytics = useAnalytics(deviceId, visitedStatistics, reading?.receivedAt)

  function select(view: AnalysisView) {
    if (view === 'statistics') setVisitedStatistics(true)
    setSelected(view)
  }

  return (
    <section className="analysis-panel" aria-label="Análisis">
      <AnalysisTabs id={id} selected={selected} onSelect={select} />
      <div className="analysis-panel__content">
        <div
          id={`${id}-panel-evolution`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-evolution`}
          tabIndex={0}
          hidden={selected !== 'evolution'}
        >
          {selected === 'evolution' && <EvolutionView history={history} reading={reading} projection={projection} />}
        </div>
        <div
          id={`${id}-panel-statistics`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-statistics`}
          tabIndex={0}
          hidden={selected !== 'statistics'}
        >
          {selected === 'statistics' && <StatisticsView history={history} analytics={analytics} projection={projection} />}
        </div>
      </div>
    </section>
  )
}
