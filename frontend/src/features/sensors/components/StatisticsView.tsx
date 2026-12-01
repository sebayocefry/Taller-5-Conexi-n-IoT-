import { previewEstimates, previewHistory } from '../evolution-preview'
import { previewHourlyAverages, previewStatisticsPeriod, previewSummary } from '../statistics-preview'
import HourlyAverages from './HourlyAverages'
import StatisticsProjection from './StatisticsProjection'
import StatisticsSummary from './StatisticsSummary'
import './StatisticsView.css'

export default function StatisticsView() {
  return (
    <div className="statistics">
      <StatisticsSummary summary={previewSummary} period={previewStatisticsPeriod} />
      <HourlyAverages averages={previewHourlyAverages} period={previewStatisticsPeriod} />
      <StatisticsProjection readings={previewHistory} estimates={previewEstimates} />
    </div>
  )
}
