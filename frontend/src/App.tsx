import AnalysisPanel from './features/sensors/components/AnalysisPanel'
import MonitoringPanel from './features/sensors/components/MonitoringPanel'
import './styles/dashboard-layout.css'

function App() {
  return (
    <main className="dashboard">
      <MonitoringPanel />
      <AnalysisPanel />
    </main>
  )
}

export default App
