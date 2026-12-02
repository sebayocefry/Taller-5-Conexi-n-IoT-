import AnalysisPanel from './features/sensors/components/AnalysisPanel'
import MonitoringPanel from './features/sensors/components/MonitoringPanel'
import { useLatestReading } from './features/sensors/hooks/useLatestReading'
import { useProjections } from './features/sensors/hooks/useProjections'
import { config } from './shared/config/env'
import './styles/dashboard-layout.css'

function App() {
  const { reading, status, loading, readingError, statusError, history } = useLatestReading(config.deviceId)
  const projection = useProjections(config.deviceId, status, reading?.receivedAt, loading)

  return (
    <main className="dashboard">
      <MonitoringPanel reading={reading} status={status} loading={loading}
        readingError={readingError} statusError={statusError} />
      <AnalysisPanel history={history} deviceId={config.deviceId} reading={reading} projection={projection} />
    </main>
  )
}

export default App
