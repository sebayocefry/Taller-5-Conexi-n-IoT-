export interface SensorReading{
    _id?: string;
    deviceId: string;
    temperatura: number;
    humedad: number;
    nivelAgua: number;
    receivedAt: string;
    __v?: number;
}

export interface DeviceStatus {
    deviceId: string
    status: 'ONLINE' | 'OFFLINE'
    checkedAt: string
}

export interface SensorHistory {
    readings: readonly SensorReading[] | null
    error: boolean
}

interface AnalyticsAverages {
    totalLecturas: number
    temperaturaPromedio: number | null
    humedadPromedio: number | null
}

export interface AnalyticsSummary extends AnalyticsAverages {
    deviceId: string
    temperaturaMaxima: number | null
    temperaturaMinima: number | null
    humedadMaxima: number | null
    humedadMinima: number | null
}

export interface HourlyAverage extends AnalyticsAverages {
    hora: string | null
}

export interface HistoryPeriod {
    start: number
    end: number
}

export interface HourlyAnalytics {
    period: HistoryPeriod
    averages: HourlyAverage[]
}
export interface EstimatedValues {
    temperatura: number | null
    humedad: number | null
}

export interface ProjectionEstimate extends EstimatedValues {
    minutos: 10 | 20 | 30
    fecha: string
}

export interface AvailableProjections {
    estado: 'OK'
    referenciaAt: string
    origenAt: string
    estimacionEnReferencia: EstimatedValues
    proyecciones: ProjectionEstimate[]
}

export type ProjectionResponse = AvailableProjections | {
    estado: 'DATOS_INSUFICIENTES'
    referenciaAt: string | null
}

export type ProjectionState = {
    status: 'available'
    data: AvailableProjections
} | {
    status: 'loading' | 'offline' | 'unknown' | 'no-readings' | 'stale' | 'insufficient' | 'unavailable' | 'error'
}
