import { useId } from 'react'
import {
  Area, AreaChart, CartesianGrid, ReferenceArea, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { historyDateFormat, historyTimeFormat, historyValueFormat, type ProjectionPoint } from '../evolution-history'

const series = {
  temperature: { label: 'Temperatura', unit: '°C', color: 'var(--color-mint)', estimate: 'estimatedTemperature' },
  humidity: { label: 'Humedad', unit: '%', color: 'var(--color-humidity)', estimate: 'estimatedHumidity' },
} as const

interface HistoryAreaChartProps {
  metric: keyof typeof series
  points: ProjectionPoint[]
  domain: [number, number]
  ticks: number[]
  syncId: string
  projectionStart?: number
}

export default function HistoryAreaChart({ metric, points, domain, ticks, syncId, projectionStart }: HistoryAreaChartProps) {
  const gradientId = useId()
  const { label, unit, color, estimate } = series[metric]
  const validCount = points.filter((point) => point[metric] !== null).length
  const hasEstimates = projectionStart !== undefined
    && points.some((point) => point.time > projectionStart && typeof point[estimate] === 'number')
  const completeForecast = points.every((point) => point[estimate] !== null)
  const showProjection = projectionStart !== undefined && projectionStart < domain[1]

  return (
    <section className="evolution-series" aria-label={projectionStart === undefined ? `${label} histórica` : `${label} registrada y estimada`}>
      <h3>{label} <span>({unit})</span></h3>
      {projectionStart !== undefined && !hasEstimates && <p className="evolution-series__empty">Estimaciones no disponibles.</p>}
      {validCount === 0 && !hasEstimates ? <p className="evolution-series__empty">Sin mediciones válidas.</p> : (
        <div className="evolution-chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart
              data={points}
              syncId={syncId}
              syncMethod="value"
              accessibilityLayer
              margin={{ top: 8, right: 28, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.32} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.015} />
                </linearGradient>
              </defs>
              {showProjection && (
                <ReferenceArea x1={projectionStart} x2={domain[1]} fill={color} fillOpacity={0.08} stroke="none" />
              )}
              <CartesianGrid vertical={false} stroke="var(--color-mint)" strokeOpacity={0.14} />
              <XAxis
                type="number"
                dataKey="time"
                scale="time"
                domain={domain}
                ticks={ticks}
                interval={0}
                tickFormatter={(time: number) => historyTimeFormat.format(time)}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--color-mint)', fontSize: 11 }}
                tickMargin={8}
              />
              <YAxis
                width={52}
                domain={metric === 'humidity' ? [0, 100] : ['auto', 'auto']}
                tickFormatter={(value: number) => historyValueFormat.format(value)}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--color-mint)', fontSize: 11 }}
              />
              <Tooltip
                isAnimationActive={false}
                filterNull={false}
                cursor={{ stroke: 'var(--color-mint)', strokeOpacity: 0.5 }}
                content={({ active, label: time, payload }) => {
                  if (!active || time == null || !Number.isFinite(Number(time))) return null
                  const entries = payload?.filter((item) => typeof item.value === 'number') ?? []
                  return (
                    <div className="evolution-tooltip">
                      <p>{historyDateFormat.format(Number(time))}</p>
                      {entries.length === 0 && <p>Sin datos</p>}
                      {entries.map(({ dataKey, value }) => (
                        <p key={String(dataKey)}>
                          {projectionStart !== undefined && (dataKey === estimate ? 'Estimación: ' : 'Medición: ')}
                          {`${historyValueFormat.format(Number(value))} ${unit}`}
                        </p>
                      ))}
                    </div>
                  )
                }}
              />
              <Area
                name={label}
                unit={unit}
                type="linear"
                dataKey={metric}
                stroke={color}
                fill={projectionStart === undefined ? `url(#${gradientId})` : 'none'}
                strokeWidth={2}
                dot={{ r: validCount === 1 ? 4 : 1.3, strokeWidth: 0, fill: color }}
                connectNulls={false}
                isAnimationActive={false}
              />
              {hasEstimates && (
                <Area
                  name="Estimación"
                  unit={unit}
                  type="linear"
                  dataKey={estimate}
                  stroke={color}
                  strokeDasharray="5 4"
                  fill="none"
                  strokeWidth={2}
                  dot={{ r: 3, strokeWidth: 0, fill: color }}
                  connectNulls={completeForecast}
                  isAnimationActive={false}
                />
              )}
              {showProjection && (
                <ReferenceLine x={projectionStart} stroke="var(--color-mint)" strokeOpacity={0.65} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  )
}
