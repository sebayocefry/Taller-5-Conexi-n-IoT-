import { TEMPERATURE_SCALE } from '../sensor-config'
import type { SensorReading } from '../types'
import ConnectionIndicator, { type ConnectionStatus } from './ConnectionIndicator'
import HumidityIndicator from './HumidityIndicator'
import TemperatureIndicator from './TemperatureIndicator'
import WaterLevelIndicator from './WaterLevelIndicator'

interface MonitoringPanelProps {
  status: ConnectionStatus
  reading: SensorReading | null
  loading: boolean
  readingError: boolean
  statusError: boolean
}

export default function MonitoringPanel({ reading, status, loading, readingError, statusError }: MonitoringPanelProps) {
  return (
    <section className="monitoring-panel" aria-labelledby="monitoring-title">
      <header className="monitoring-panel__header">
        <h1 id="monitoring-title">Monitoreo IoT</h1>
        <p>Estación ambiental</p>
      </header>

      <div>
        <ConnectionIndicator status={status} lastReadingAt={reading?.receivedAt} />
        <div className="connection__notices" role="status">
          {loading && <p>Cargando mediciones del ESP32…</p>}
          {readingError && (
            <p>{reading ? 'No se pudo actualizar la medición. Se conserva la última lectura.' : 'No se pudo consultar la última medición.'}</p>
          )}
          {!loading && !readingError && !reading && <p>Sin mediciones registradas para este dispositivo.</p>}
          {statusError && <p>No se pudo consultar el estado del ESP32.</p>}
        </div>
      </div>

      <div className="monitoring-panel__indicators">
        <TemperatureIndicator temperature={reading?.temperatura} {...TEMPERATURE_SCALE} />
        <div className="monitoring-panel__secondary-indicators">
          <HumidityIndicator humidity={reading?.humedad} />
          <WaterLevelIndicator level={reading?.nivelAgua} />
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
