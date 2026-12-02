import { prepareHourlySlots } from '../analytics-hours'
import { historyDateFormat, historyValueFormat } from '../evolution-history'
import { TEMPERATURE_SCALE } from '../sensor-config'
import type { HourlyAnalytics } from '../types'

interface HourlyAveragesProps {
  result?: HourlyAnalytics
  error: boolean
  hasReference: boolean
}

const hourFormat = new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const hourDescription = new Intl.DateTimeFormat('es-CL', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZoneName: 'shortOffset',
})

export default function HourlyAverages({ result, error, hasReference }: HourlyAveragesProps) {
  const slots = result ? prepareHourlySlots(result.averages, result.period) : []
  const { min, max } = TEMPERATURE_SCALE
  const waitingMessage = hasReference ? 'Cargando promedios…' : 'Se necesita una última lectura válida para definir el periodo.'

  return (
    <section className="statistics-section">
      <header className="statistics-heading">
        <h2>Promedios por hora</h2>
        {result ? <p>Periodo consultado · {historyDateFormat.format(result.period.start)} a {historyDateFormat.format(result.period.end)} (hora local)</p>
          : <p>Ocho intervalos horarios · Hora local</p>}
      </header>
      {error && (
        <p className="statistics-notice" role="status">{result
          ? 'Promedios sin actualizar. Se conserva el último periodo consultado.'
          : 'No se pudieron consultar los promedios horarios.'}</p>
      )}
      {slots.length === 0 ? !error && <p className="statistics-notice" role="status">{waitingMessage}</p> : (
        <ul className="statistics-hours" tabIndex={0} aria-label="Promedios horarios">
        {slots.map(({ time, average, partial }) => {
          const temperature = average?.temperaturaPromedio
          const humidity = average?.humedadPromedio
          const hasTemperature = typeof temperature === 'number' && Number.isFinite(temperature)
          const hasHumidity = typeof humidity === 'number' && Number.isFinite(humidity) && humidity >= 0 && humidity <= 100
          const progress = hasTemperature ? Math.min(100, Math.max(0, (temperature - min) * 100 / (max - min))) : 0

          return (
            <li key={time} className="statistics-hours__slot">
              <time dateTime={new Date(time).toISOString()} aria-label={hourDescription.format(time)} title={hourDescription.format(time)}>
                {hourFormat.format(time)}
              </time>
              {!average ? <p className="statistics-hours__note">Sin datos</p> : (
                <>
                  <div className="statistics-hours__temperature" aria-label={hasTemperature
                    ? `Temperatura: ${historyValueFormat.format(temperature)} grados Celsius` : 'Temperatura no disponible'} role="img">
                    <svg viewBox="0 0 64 64" aria-hidden="true">
                      <circle cx="32" cy="32" r="29" />
                      {hasTemperature && (
                        <circle cx="32" cy="32" r="29" pathLength="100" strokeDasharray="100 100"
                          strokeDashoffset={100 - progress} transform="rotate(-90 32 32)" />
                      )}
                    </svg>
                    <span>{hasTemperature ? `${historyValueFormat.format(temperature)} °C` : '—'}</span>
                  </div>
                  <p className="statistics-hours__humidity" aria-label={hasHumidity ? undefined : 'Humedad no disponible'}>
                    <svg viewBox="0 0 16 20" aria-hidden="true">
                      <path d="M8 1C6.5 4.5 2 9 2 13a6 6 0 0 0 12 0c0-4-4.5-8.5-6-12Z" />
                    </svg>
                    {hasHumidity ? `${historyValueFormat.format(humidity)} %` : '—'}
                  </p>
                </>
              )}
              {partial && <p className="statistics-hours__note">Hora parcial</p>}
            </li>
          )
        })}
        </ul>
      )}
    </section>
  )
}
