import { previewTemperatureScale } from '../evolution-preview'
import ConnectionIndicator, { type ConnectionStatus } from './ConnectionIndicator'
import HumidityIndicator from './HumidityIndicator'
import TemperatureIndicator from './TemperatureIndicator'
import WaterLevelIndicator from './WaterLevelIndicator'

interface MonitoringReading {
  status: ConnectionStatus
  lastReadingAt: string | null
  temperature: number | null
  humidity: number | null
  waterLevel: number | null
}

const previewReading: MonitoringReading = {
  status: 'ONLINE',
  lastReadingAt: '2026-12-01T15:45:00.000Z',
  temperature: 24.8,
  humidity: 58,
  waterLevel: 3,
}
export default function MonitoringPanel({ reading = previewReading }: { reading?: MonitoringReading } = {}) {
  return (
    <section className="monitoring-panel" aria-labelledby="monitoring-title">
      <header className="monitoring-panel__header">
        <h1 id="monitoring-title">Monitoreo IoT</h1>
        <p>Estación ambiental</p>
      </header>

      <ConnectionIndicator status={reading.status} lastReadingAt={reading.lastReadingAt} />

      <div className="monitoring-panel__indicators">
        <TemperatureIndicator temperature={reading.temperature} {...previewTemperatureScale} />
        <div className="monitoring-panel__secondary-indicators">
          <HumidityIndicator humidity={reading.humidity} />
          <WaterLevelIndicator level={reading.waterLevel} />
        </div>
      </div>

      <footer className="monitoring-panel__footer">Taller 5 · IoT</footer>

      <svg
        className="monitoring-panel__waves"
        viewBox="0 0 600 240"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0 100C117 40 212 62 325 113S521 150 600 79V240H0Z" />
        <path d="M0 145C130 96 211 119 320 158S504 179 600 133V240H0Z" />
        <path d="M0 188C132 154 216 174 320 193S502 207 600 173V240H0Z" />
      </svg>
    </section>
  )
}
