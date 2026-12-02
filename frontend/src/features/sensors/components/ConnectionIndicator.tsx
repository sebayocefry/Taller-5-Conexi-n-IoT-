import './ConnectionIndicator.css'

export type ConnectionStatus = 'ONLINE' | 'OFFLINE' | 'UNKNOWN'

interface ConnectionIndicatorProps {
  status: ConnectionStatus
  lastReadingAt?: string | null
}

const statusLabels: Record<ConnectionStatus, string> = {
  ONLINE: 'ESP32 conectado',
  OFFLINE: 'ESP32 desconectado',
  UNKNOWN: 'Estado desconocido',
}

const readingDateFormat = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'short',
  timeStyle: 'short',
})

export default function ConnectionIndicator({ status, lastReadingAt }: ConnectionIndicatorProps) {
  const readingDate = lastReadingAt ? new Date(lastReadingAt) : null
  const validDate = readingDate !== null && Number.isFinite(readingDate.getTime())

  return (
    <div className="connection">
      <p className="connection__badge" data-status={status} role="status">
        <span className="connection__dot" aria-hidden="true" />
        {statusLabels[status]}
      </p>
      <p className="connection__reading">
        Última lectura:{' '}
        {validDate ? (
          <time dateTime={readingDate.toISOString()}>{readingDateFormat.format(readingDate)}</time>
        ) : 'No disponible'}
      </p>
      {status === 'OFFLINE' && validDate && (
        <p className="connection__reading">Se muestran las últimas mediciones registradas.</p>
      )}
    </div>
  )
}
