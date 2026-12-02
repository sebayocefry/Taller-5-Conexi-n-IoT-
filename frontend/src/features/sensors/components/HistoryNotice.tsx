import type { SensorHistory } from '../types'

export default function HistoryNotice({ readings, error }: SensorHistory) {
  let message: string | undefined
  if (error) {
    message = readings?.length
      ? 'No se pudo actualizar el histórico. Se conservan las últimas mediciones recibidas.'
      : 'No se pudo consultar el histórico.'
  } else if (readings === null) {
    message = 'Cargando histórico…'
  } else if (readings.length === 0) {
    message = 'Sin datos para este periodo.'
  }

  return message && <p className="evolution-series__empty" role="status">{message}</p>
}
