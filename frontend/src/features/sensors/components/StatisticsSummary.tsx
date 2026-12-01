import { historyDateFormat, historyValueFormat } from '../evolution-history'
import type { AnalyticsSummary, HistoryPeriod } from '../statistics-preview'

interface StatisticsSummaryProps {
  summary?: AnalyticsSummary | null
  period?: HistoryPeriod
}

function formatMetric(value: number | null, unit: '°C' | '%') {
  if (typeof value !== 'number' || !Number.isFinite(value) || (unit === '%' && (value < 0 || value > 100))) {
    return 'No disponible'
  }
  return `${historyValueFormat.format(value)} ${unit}`
}

export default function StatisticsSummary({ summary, period }: StatisticsSummaryProps) {
  const total = summary?.totalLecturas
  const hasReadings = summary && Number.isInteger(total) && total !== undefined && total > 0
  const hasPeriod = period && Number.isFinite(period.start) && Number.isFinite(period.end) && period.start <= period.end

  return (
    <section className="statistics-section">
      <header className="statistics-heading">
        <h2>Resumen estadístico</h2>
        {hasPeriod && (
          <p>Historial simulado completo · {historyDateFormat.format(period.start)} a {historyDateFormat.format(period.end)}</p>
        )}
      </header>
      {hasReadings ? (
        <>
          <p className="statistics-summary__count">{total} mediciones analizadas</p>
          <table className="statistics-summary__table" aria-label="Resumen de temperatura y humedad">
            <thead>
              <tr><th scope="col">Variable</th><th scope="col">Promedio</th><th scope="col">Máximo</th><th scope="col">Mínimo</th></tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">Temperatura</th>
                <td>{formatMetric(summary.temperaturaPromedio, '°C')}</td>
                <td>{formatMetric(summary.temperaturaMaxima, '°C')}</td>
                <td>{formatMetric(summary.temperaturaMinima, '°C')}</td>
              </tr>
              <tr>
                <th scope="row">Humedad</th>
                <td>{formatMetric(summary.humedadPromedio, '%')}</td>
                <td>{formatMetric(summary.humedadMaxima, '%')}</td>
                <td>{formatMetric(summary.humedadMinima, '%')}</td>
              </tr>
            </tbody>
          </table>
        </>
      ) : <p>Sin mediciones disponibles para el resumen.</p>}
    </section>
  )
}
