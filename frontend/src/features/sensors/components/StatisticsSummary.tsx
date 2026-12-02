import { historyValueFormat } from '../evolution-history'
import type { AnalyticsSummary } from '../types'

interface StatisticsSummaryProps {
  summary?: AnalyticsSummary | null
  error: boolean
}

function formatMetric(value: number | null, unit: '°C' | '%') {
  if (typeof value !== 'number' || !Number.isFinite(value) || (unit === '%' && (value < 0 || value > 100))) {
    return 'No disponible'
  }
  return `${historyValueFormat.format(value)} ${unit}`
}

export default function StatisticsSummary({ summary, error }: StatisticsSummaryProps) {
  const hasReadings = summary && Number.isInteger(summary.totalLecturas) && summary.totalLecturas > 0

  return (
    <section className="statistics-section">
      <header className="statistics-heading">
        <h2>Resumen estadístico</h2>
        <p>Histórico completo del dispositivo</p>
      </header>
      {error && (
        <p className="statistics-notice" role="status">{hasReadings
          ? 'Resumen sin actualizar. Se conservan los últimos resultados recibidos.'
          : 'No se pudo consultar el resumen estadístico.'}</p>
      )}
      {hasReadings ? (
        <>
          <p className="statistics-summary__count">
            {historyValueFormat.format(summary.totalLecturas)} {summary.totalLecturas === 1 ? 'medición analizada' : 'mediciones analizadas'}
          </p>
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
      ) : !error && (
        <p className="statistics-notice" role="status">{summary === undefined
          ? 'Cargando resumen…' : 'Sin mediciones disponibles para el resumen.'}</p>
      )}
    </section>
  )
}
