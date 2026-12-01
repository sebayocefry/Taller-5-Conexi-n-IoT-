import { historyDateFormat, historyTimeFormat, type HistoryPoint, type WaterSegment } from '../evolution-history'

interface WaterHistoryTimelineProps {
  segments: WaterSegment[]
  first: HistoryPoint
  last: HistoryPoint
  ticks: number[]
}

const legend = [0, 1, 2, 3, 4, null]

function levelLabel(level: number | null) {
  return level === null ? 'Sin datos' : `Nivel ${level} de 4`
}

export default function WaterHistoryTimeline({ segments, first, last, ticks }: WaterHistoryTimelineProps) {
  const duration = last.time - first.time
  const latest = `${historyDateFormat.format(last.time)} · ${levelLabel(last.waterLevel)}`

  return (
    <section className="evolution-series">
      <h3>Nivel de agua</h3>
      {duration === 0 ? (
        <p className="evolution-series__empty">{latest}</p>
      ) : (
        <>
          <div className="water-history__plot" aria-hidden="true">
            <div className="water-history__track">
              {segments.map(({ start, end, level }) => {
                const width = 100 * (end - start) / duration
                return (
                  <span
                    key={start}
                    data-level={level ?? 'unknown'}
                    style={{ width: `${width}%` }}
                    title={`${levelLabel(level)} · ${historyDateFormat.format(start)} – ${historyDateFormat.format(end)}`}
                  >
                    {width >= 8 && (level ?? '—')}
                  </span>
                )
              })}
            </div>
            <div className="water-history__times">
              {ticks.map((time) => <span key={time}>{historyTimeFormat.format(time)}</span>)}
            </div>
          </div>
          <ul className="water-history__legend" aria-label="Leyenda de niveles">
            {legend.map((level) => (
              <li key={level ?? 'unknown'}>
                <span data-level={level ?? 'unknown'} aria-hidden="true" />
                {level ?? 'Sin datos'}
              </li>
            ))}
          </ul>
          <details className="water-history__details">
            <summary>Consultar intervalos de nivel de agua</summary>
            <ul>
              {segments.map(({ start, end, level }) => (
                <li key={start}>
                  {levelLabel(level)} · {historyDateFormat.format(start)} a {historyDateFormat.format(end)}
                </li>
              ))}
            </ul>
            <p>Última observación: {latest}</p>
          </details>
        </>
      )}
    </section>
  )
}
