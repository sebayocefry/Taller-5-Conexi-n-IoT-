import { useId } from 'react'
import './HumidityIndicator.css'

interface HumidityIndicatorProps {
  humidity: number | null | undefined
}

const dropPath = 'M56 5C47 25 7 67 7 96a49 49 0 0 0 98 0C105 67 65 25 56 5Z'
const dropTop = 5
const dropBottom = 145
const humidityFormat = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 1 })

export default function HumidityIndicator({ humidity }: HumidityIndicatorProps) {
  const id = useId()
  const clipId = `${id}-drop`
  const fillId = `${id}-liquid`
  const hasHumidity = typeof humidity === 'number' && Number.isFinite(humidity)
    && humidity >= 0 && humidity <= 100
  const level = hasHumidity ? Math.min(100, Math.max(0, humidity)) : null
  const value = hasHumidity ? humidityFormat.format(humidity) : null
  const surface = level === null ? dropBottom : dropBottom - (dropBottom - dropTop) * (level / 100)
  const wave = Math.min(2, surface - dropTop, dropBottom - surface)

  return (
    <figure className="humidity-indicator">
      <svg
        viewBox="0 0 112 150"
        role="img"
        aria-label={value === null ? 'Humedad relativa no disponible' : `Humedad relativa: ${value} por ciento`}
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <path d={dropPath} />
          </clipPath>
          <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop stopColor="var(--color-humidity)" />
            <stop offset="100%" stopColor="var(--color-jade)" />
          </linearGradient>
        </defs>

        <path d={dropPath} className="humidity-indicator__background" />
        {level !== null && (
          <g clipPath={`url(#${clipId})`}>
            <path
              className="humidity-indicator__liquid"
              fill={`url(#${fillId})`}
              d={`M0 0 Q14 ${-wave} 28 0 T56 0 T84 0 T112 0 V150 H0Z`}
              transform={`translate(0 ${surface})`}
            />
          </g>
        )}
        <path d={dropPath} className="humidity-indicator__outline" />

        {value === null ? (
          <text className="humidity-indicator__unavailable" x="56" y="98">
            No disponible
          </text>
        ) : (
          <text className="humidity-indicator__value" x="56" y="103">
            {value}<tspan className="humidity-indicator__unit"> %</tspan>
          </text>
        )}
      </svg>
      <figcaption>Humedad</figcaption>
    </figure>
  )
}
