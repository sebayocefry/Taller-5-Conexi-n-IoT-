import type { EnvironmentalEstimate } from '../evolution-preview'
import type { HistoryPoint } from '../evolution-history'

interface EnvironmentalEstimatesProps {
  current: HistoryPoint | undefined
  estimates: readonly EnvironmentalEstimate[]
}

const temperatureFormat = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})
const humidityFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 })
const horizons = [10, 20, 30]

export default function EnvironmentalEstimates({ current, estimates }: EnvironmentalEstimatesProps) {
  const slots = [
    { label: 'Ahora', temperature: current?.temperature, humidity: current?.humidity },
    ...horizons.map((minutes) => {
      const estimate = estimates.find(({ minutesAhead }) => minutesAhead === minutes)
      return { label: `+${minutes} min`, temperature: estimate?.temperature, humidity: estimate?.humidity }
    }),
  ]

  return (
    <section className="evolution-section">
      <header className="evolution-heading">
        <h2>Proyección ambiental</h2>
        <p>Lectura actual simulada y estimaciones simuladas para los próximos 30 minutos.</p>
      </header>
      <dl className="evolution-estimates">
        {slots.map(({ label, temperature, humidity }) => {
          const hasTemperature = typeof temperature === 'number' && Number.isFinite(temperature)
          const hasHumidity = typeof humidity === 'number' && Number.isFinite(humidity) && humidity >= 0 && humidity <= 100

          return (
            <div key={label} className="evolution-estimates__slot">
              <dt>{label}</dt>
              {!hasTemperature && !hasHumidity ? (
                <dd className="evolution-estimates__missing">
                  {label === 'Ahora' ? 'Lectura no disponible' : 'Estimación no disponible'}
                </dd>
              ) : (
                <>
                  <dd className="evolution-estimates__temperature">
                    {hasTemperature ? `${temperatureFormat.format(temperature)} °C` : 'Temperatura no disponible'}
                  </dd>
                  <dd className="evolution-estimates__humidity">
                    <svg viewBox="0 0 16 20" aria-hidden="true" focusable="false">
                      <path d="M8 1C6.5 4.5 2 9 2 13a6 6 0 0 0 12 0c0-4-4.5-8.5-6-12Z" />
                    </svg>
                    {hasHumidity ? `${humidityFormat.format(humidity)} %` : 'Humedad no disponible'}
                  </dd>
                </>
              )}
            </div>
          )
        })}
      </dl>
    </section>
  )
}
