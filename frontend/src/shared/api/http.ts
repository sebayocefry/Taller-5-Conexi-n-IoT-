import { config } from '../config/env'

export class HttpError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Error HTTP: ${status}`)
    this.status = status
  }
}

export async function httpGet<T>(
  path: string,
  params?: Record<string, string>,
  signal?: AbortSignal
): Promise<T> {
  const url = new URL(`${config.apiUrl.replace(/\/+$/, '')}${path}`, window.location.origin)

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value)
    }
  }

  const timeout = AbortSignal.timeout(8_000)
  const response = await fetch(url, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    cache: 'no-store',
  })

  if (!response.ok) {
    throw new HttpError(response.status)
  }

  return (await response.json()) as T
}
