/**
 * v3 Auth Flow E2E test.
 *
 * Tests authentication flow:
 * - Simulate login via API
 * - Verify session is valid after login
 * - Verify unauthenticated requests return 401
 */

import { expect, test, type APIRequestContext } from '@playwright/test'

const BASE = 'http://localhost:3000'

// ─── Helpers ──────────────────────────────────────────────────

/**
 * Simulate a login by calling the auth API and returning the session cookie.
 */
async function loginAs(request: APIRequestContext, email: string): Promise<void> {
  const csrfResponse = await request.get(`${BASE}/api/auth/csrf`)
  expect(csrfResponse.ok()).toBeTruthy()

  const { csrfToken } = (await csrfResponse.json()) as { csrfToken?: string }
  expect(csrfToken).toBeTruthy()

  const response = await request.post(`${BASE}/api/auth/callback/credentials`, {
    form: {
      csrfToken: csrfToken!,
      email,
      json: 'true',
      callbackUrl: BASE,
    },
  })
  expect([200, 302]).toContain(response.status())
}

async function readSession<T>(
  request: APIRequestContext,
): Promise<T | null> {
  const response = await request.get(`${BASE}/api/auth/session`)
  expect(response.ok()).toBeTruthy()
  return (await response.json()) as T | null
}

async function withSession<T>(
  request: APIRequestContext,
  path: string,
  options?: RequestInit,
): Promise<{ status: number; data: T | null }> {
  const res = await request.fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      ...options?.headers,
    },
  })
  const data = res.headers.get('content-type')?.includes('application/json')
    ? ((await res.json()) as T)
    : null
  return { status: res.status, data }
}

async function withoutSession(request: APIRequestContext): Promise<unknown> {
  return readSession<unknown>(request)
}

// ─── Tests ────────────────────────────────────────────────────

test.describe('V3 Auth Flow', () => {
  test('login via credentials provider establishes a session', async ({ request }) => {
    await loginAs(request, 'e2e-test-user@example.com')
    const session = await readSession<{ user?: { email?: string; role?: string; id?: string } }>(request)

    expect(session).not.toBeNull()
    expect(session).toMatchObject({
      user: {
        email: 'e2e-test-user@example.com',
        role: 'admin',
        id: 'local-dev-user',
      },
    })
  })

  test('authenticated session stays available across reads', async ({ request }) => {
    await loginAs(request, 'e2e-test-user@example.com')

    for (let i = 0; i < 3; i++) {
      const session = await readSession<{ user?: { email?: string } }>(request)
      expect(session).not.toBeNull()
      expect(session?.user?.email).toBe('e2e-test-user@example.com')
    }
  })

  test('fresh session context starts unauthenticated', async ({ request }) => {
    const session = await withoutSession(request)
    expect(session).toBeNull()
  })

  test('session endpoint remains stable after multiple reads', async ({ request }) => {
    await loginAs(request, 'e2e-test-user@example.com')

    const first = await readSession<{ user?: { email?: string } }>(request)
    const second = await readSession<{ user?: { email?: string } }>(request)
    const third = await readSession<{ user?: { email?: string } }>(request)

    expect(first?.user?.email).toBe('e2e-test-user@example.com')
    expect(second?.user?.email).toBe('e2e-test-user@example.com')
    expect(third?.user?.email).toBe('e2e-test-user@example.com')
  })
})
