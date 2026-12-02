const projectionAgeSeconds = Number(import.meta.env.VITE_PROJECTION_MAX_AGE_SECONDS)

export const config = {
  apiUrl: import.meta.env.VITE_API_URL?.trim() || '/api',
  deviceId: import.meta.env.VITE_DEVICE_ID?.trim() || 'esp32_1',
  projectionMaxAgeMs: (Number.isInteger(projectionAgeSeconds) && projectionAgeSeconds >= 1
    && projectionAgeSeconds <= 300 ? projectionAgeSeconds : 75) * 1_000,
}
