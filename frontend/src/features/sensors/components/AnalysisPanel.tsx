import { useId, useState } from 'react'
import AnalysisTabs, { type AnalysisView } from './AnalysisTabs'
import EvolutionView from './EvolutionView'
import StatisticsView from './StatisticsView'

export default function AnalysisPanel() {
  const id = useId()
  const [selected, setSelected] = useState<AnalysisView>('evolution')

  return (
    <section className="analysis-panel" aria-label="Análisis">
      <AnalysisTabs id={id} selected={selected} onSelect={setSelected} />
      <div className="analysis-panel__content">
        <div
          id={`${id}-panel-evolution`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-evolution`}
          tabIndex={0}
          hidden={selected !== 'evolution'}
        >
          {selected === 'evolution' && <EvolutionView />}
        </div>
        <div
          id={`${id}-panel-statistics`}
          role="tabpanel"
          aria-labelledby={`${id}-tab-statistics`}
          tabIndex={0}
          hidden={selected !== 'statistics'}
        >
          {selected === 'statistics' && <StatisticsView />}
        </div>
      </div>
    </section>
  )
}
