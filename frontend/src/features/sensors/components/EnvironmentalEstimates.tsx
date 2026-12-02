import { historyDateFormat, historyTimeFormat, historyValueFormat } from '../evolution-history'
import { projectionMessages } from '../projection-view'
import type { ProjectionState, SensorReading } from '../types'

interface EnvironmentalEstimatesProps {
  current: SensorReading | null
  projection: ProjectionState
}

export default function EnvironmentalEstimates({ current, projection }: EnvironmentalEstimatesProps) {
  const available = projection.status === 'available'

  const slots = available ? [
    { label: 'Ahora', time: current?.receivedAt, temperature: current?.temperatura, humidity: current?.humedad },
    ...projection.data.proyecciones.map(({ minutos, fecha, temperatura, humedad }) => ({
      label: `+${minutos} min`, time: fecha, temperature: temperatura, humidity: humedad,
    })),
  ] : []

  return (
    <section className="evolution-section">
      <header className="evolution-heading">
        <h2>Proyección ambiental</h2>
        {available
          ? <p>Estimaciones desde la lectura de referencia del {historyDateFormat.format(Date.parse(projection.data.referenciaAt))}.</p>
          : <p role="status">{projectionMessages[projection.status]}</p>}
      </header>
      {available && <dl className="evolution-estimates">
        {slots.map(({ label, time, temperature, humidity }) => {
          const hasTemperature = typeof temperature === 'number' && Number.isFinite(temperature)
          const hasHumidity = typeof humidity === 'number' && Number.isFinite(humidity) && humidity >= 0 && humidity <= 100

          return (
            <div key={label} className="evolution-estimates__slot">
              <dt>{label}</dt>
              {time && <dd className="evolution-estimates__time">
                <time dateTime={time}>{historyTimeFormat.format(Date.parse(time))}</time>
              </dd>}
              {!hasTemperature && !hasHumidity ? (
                <dd className="evolution-estimates__missing">
                  <span aria-hidden="true">Sin datos</span>
                  <span className="evolution-estimates__sr-only">
                    {label === 'Ahora' ? 'Lectura no disponible' : 'Estimación no disponible'}
                  </span>
                </dd>
              ) : (
                <>
                  <dd className="evolution-estimates__temperature">
                    {hasTemperature ? `${historyValueFormat.format(temperature)} °C` : (
                      <span role="img" aria-label="Temperatura no disponible">—</span>
                    )}
                  </dd>
                  <dd className="evolution-estimates__humidity">
                    <svg viewBox="0 0 16 20" aria-hidden="true" focusable="false">
                      <path d="M8 1C6.5 4.5 2 9 2 13a6 6 0 0 0 12 0c0-4-4.5-8.5-6-12Z" />
                    </svg>
                    {hasHumidity ? `${historyValueFormat.format(humidity)} %` : (
                      <span role="img" aria-label="Humedad no disponible">—</span>
                    )}
                  </dd>
                </>
              )}
            </div>
          )
        })}
      </dl>}
    </section>
  )
}
