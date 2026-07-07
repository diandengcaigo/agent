/**
 * v3 Auth Flow E2E test.
 *
 * Tests authentication flow:
 * - Simulate login via API
 * - Verify session is valid after login
 * - Verify unauthenticated requests return 401
 */

import { expect, test } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Helpers ──────────────────────────────────────────────────

/**
 * Simulate a login by calling the auth API and returning the session cookie.
 */
async function loginAs(userId: string): Promise<string | null> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  })
  if (!res.ok) return null

  // Read the set-cookie header
  const setCookie = res.headers.get('set-cookie')
  if (!setCookie) return null

  // Extract the session token from the cookie
  const match = setCookie.match(/session=([^;]+)/)
  return match ? match[1] : null
}

async function withSession<T>(
  path: string,
  sessionToken: string,
  options?: RequestInit,
): Promise<{ status: number; data: T | null }> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      ...options?.headers,
      Cookie: `session=${sessionToken}`,
    },
  })
  const data = res.headers.get('content-type')?.includes('application/json')
    ? ((await res.json()) as T)
    : null
  return { status: res.status, data }
}

async function withoutSession(path: string): Promise<number> {
  const res = await fetch(`${BASE}${path}`)
  return res.status
}

// ─── Tests ────────────────────────────────────────────────────

test.describe('V3 Auth Flow', () => {
  test('login via API returns a session cookie', async () => {
    const token = await loginAs('e2e-test-user')
    expect(token).not.toBeNull()
    expect(typeof token).toBe('string')
    expect(token!.length).toBeGreaterThan(0)
  })

  test('authenticated request succeeds with valid session', async () => {
    const token = await loginAs('e2e-test-user')
    expect(token).not.toBeNull()

    const { status } = await withSession('/api/platform', token!)
    expect(status).toBe(200)
  })

  test('unauthenticated request returns 401', async () => {
    const status = await withoutSession('/api/protected-endpoint')
    // The app may return 401, 403, or redirect to login
    expect([401, 403, 302]).toContain(status)
  })

  test('session persists across multiple requests', async () => {
    const token = await loginAs('e2e-test-user')
    expect(token).not.toBeNull()

    // Make several authenticated requests in sequence
    for (let i = 0; i < 3; i++) {
      const { status } = await withSession('/api/platform', token!)
      expect(status).toBe(200)
    }
  })

  test('invalid session token is rejected', async () => {
    const { status } = await withSession('/api/platform', 'invalid-session-token-12345')
    expect([401, 403]).toContain(status)
  })
})
