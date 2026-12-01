import { useId } from 'react'
import './TemperatureIndicator.css'

interface TemperatureIndicatorProps {
  temperature: number | null | undefined
  min: number
  max: number
}

const temperatureFormat = new Intl.NumberFormat('es-CL', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  useGrouping: false,
})

function getProgress(temperature: number, min: number, max: number) {
  const clamped = Math.min(max, Math.max(min, temperature))
  const span = max - min

  // Rescale both differences when subtracting the finite bounds would overflow.
  const ratio = Number.isFinite(span)
    ? (clamped - min) / span
    : (clamped / 2 - min / 2) / (max / 2 - min / 2)

  return 100 * ratio
}

export default function TemperatureIndicator({ temperature, min, max }: TemperatureIndicatorProps) {
  const gradientId = useId()
  const hasScale = Number.isFinite(min) && Number.isFinite(max) && min < max
  const hasTemperature = typeof temperature === 'number' && Number.isFinite(temperature)
  const value = hasTemperature ? temperatureFormat.format(temperature) : null
  const progress = hasTemperature && hasScale ? getProgress(temperature, min, max) : null

  return (
    <figure className="temperature-indicator">
      <div
        className="temperature-indicator__dial"
        role="img"
        aria-label={value === null ? 'Temperatura no disponible' : `Temperatura: ${value} grados Celsius`}
      >
        <svg viewBox="0 0 220 220" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop stopColor="var(--color-jade)" />
              <stop offset="100%" stopColor="var(--color-mint)" />
            </linearGradient>
          </defs>
          <circle className="temperature-indicator__track" cx="110" cy="110" r="103" />
          {progress !== null && (
            <circle
              className="temperature-indicator__progress"
              cx="110"
              cy="110"
              r="103"
              pathLength="100"
              stroke={`url(#${gradientId})`}
              strokeDasharray="100 100"
              strokeDashoffset={100 - progress}
              transform="rotate(-90 110 110)"
            />
          )}
        </svg>

        <div className="temperature-indicator__reading">
          <p className="temperature-indicator__label">Temperatura</p>
          {value === null ? (
            <p className="temperature-indicator__unavailable">No disponible</p>
          ) : (
            <p className="temperature-indicator__value">
              <span>{value}</span> <span className="temperature-indicator__unit">°C</span>
            </p>
          )}
        </div>
      </div>

      {hasScale && <figcaption>Escala visual: {min} a {max} °C</figcaption>}
    </figure>
  )
}
