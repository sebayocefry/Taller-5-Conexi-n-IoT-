import type { useAnalytics } from '../hooks/useAnalytics'
import type { ProjectionState, SensorHistory } from '../types'
import HourlyAverages from './HourlyAverages'
import StatisticsProjection from './StatisticsProjection'
import StatisticsSummary from './StatisticsSummary'
import './StatisticsView.css'

export default function StatisticsView({ history, analytics, projection }: {
  history: SensorHistory
  analytics: ReturnType<typeof useAnalytics>
  projection: ProjectionState
}) {
  return (
    <div className="statistics">
      <StatisticsSummary summary={analytics.summary.data} error={analytics.summary.error} />
      <HourlyAverages result={analytics.hourly.data} error={analytics.hourly.error} hasReference={analytics.hasHourlyReference} />
      <StatisticsProjection history={history} projection={projection} />
    </div>
  )
}
