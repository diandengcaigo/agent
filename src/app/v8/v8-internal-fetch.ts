import { headers } from 'next/headers'

export async function getInternalOrigin(): Promise<string> {
  const headerList = await headers()
  const host = headerList.get('host')
  if (!host) {
    throw new Error('Missing host header for internal fetch')
  }

  const protocol = headerList.get('x-forwarded-proto') ?? 'http'
  return `${protocol}://${host}`
}

export async function fetchInternalJson<T>(path: string): Promise<T> {
  const response = await fetch(`${await getInternalOrigin()}${path}`, {
    cache: 'no-store',
  })

  if (!response.ok) {
    const payload = await response.text().catch(() => '')
    throw new Error(`Internal fetch failed for ${path}: ${response.status} ${payload}`)
  }

  return response.json() as Promise<T>
}
