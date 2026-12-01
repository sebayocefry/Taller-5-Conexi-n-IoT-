import { useId } from 'react'
import './WaterLevelIndicator.css'

interface WaterLevelIndicatorProps {
  level: number | null | undefined
}

const maxLevel = 4
const scaleMarks = [4, 3, 2, 1, 0]
const tank = { x: 4, y: 9, width: 79, height: 132, rx: 12 }
const centerX = tank.x + tank.width / 2

function levelY(level: number) {
  return tank.y + tank.height * (1 - level / maxLevel)
}

export default function WaterLevelIndicator({ level }: WaterLevelIndicatorProps) {
  const id = useId()
  const clipId = `${id}-tank`
  const fillId = `${id}-water`
  const currentLevel = typeof level === 'number' && Number.isInteger(level)
    && level >= 0 && level <= maxLevel ? level : null
  const surface = levelY(currentLevel ?? 0)
  const wave = currentLevel === 0 || currentLevel === maxLevel ? 0 : 2

  return (
    <figure className="water-level-indicator">
      <svg
        viewBox="0 0 112 150"
        role="img"
        aria-label={currentLevel === null ? 'Nivel de agua no disponible' : `Nivel de agua: ${currentLevel} de ${maxLevel}`}
        focusable="false"
      >
        <defs>
          <clipPath id={clipId}>
            <rect {...tank} />
          </clipPath>
          <linearGradient id={fillId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop stopColor="var(--color-mint)" />
            <stop offset="100%" stopColor="var(--color-jade)" />
          </linearGradient>
        </defs>

        <rect {...tank} className="water-level-indicator__background" />
        {currentLevel !== null && (
          <g clipPath={`url(#${clipId})`}>
            <path
              className="water-level-indicator__liquid"
              fill={`url(#${fillId})`}
              d={`M4 0 Q14 ${-wave} 24 0 T44 0 T64 0 T84 0 V132 H4Z`}
              transform={`translate(0 ${surface})`}
            />
          </g>
        )}
        <rect {...tank} className="water-level-indicator__outline" />
        <path className="water-level-indicator__reflection" d="M12 25v34" />

        {scaleMarks.map((mark) => (
          <g
            key={mark}
            className="water-level-indicator__mark"
            data-current={mark === currentLevel}
            transform={`translate(0 ${levelY(mark)})`}
          >
            <path d="M88 0h8" />
            <text x="105" y="0">{mark}</text>
          </g>
        ))}

        {currentLevel === null ? (
          <text className="water-level-indicator__unavailable" x={centerX} y="72">
            <tspan x={centerX}>No</tspan>{' '}
            <tspan x={centerX} dy="16">disponible</tspan>
          </text>
        ) : (
          <text className="water-level-indicator__value" x={centerX} y="75">
            {currentLevel}/{maxLevel}
          </text>
        )}
      </svg>
      <figcaption>Nivel de agua</figcaption>
    </figure>
  )
}
