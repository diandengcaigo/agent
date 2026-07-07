// V3 POC: Local mode (no-login fallback)
// Feature flag control: when authEnabled=false, creates a default user for the session
// Allows development without OAuth setup

import { createHash, randomBytes } from 'node:crypto'

import type { AuthenticatedUser } from './require-user'
import { authConfig } from './auth-config'

/**
 * Check whether auth is enabled via feature flag.
 * When false, the app runs in local mode with a default user.
 */
export function isAuthEnabled(): boolean {
  // Read from environment variable; default to true in production
  const flag = process.env.AUTH_ENABLED ?? 'true'
  return flag === 'true' || flag === '1'
}

/**
 * Generate a deterministic local-mode user based on hostname and a stable salt.
 * This avoids creating real OAuth sessions while still providing a user context.
 */
export function getLocalUser(): AuthenticatedUser {
  const hostname = process.env.HOSTNAME ?? 'localhost'
  const seed = `${hostname}-local-dev`
  const hash = createHash('sha256').update(seed).digest('hex').slice(0, 12)

  return {
    id: `local-${hash}`,
    role: 'admin',
    name: 'Local Developer',
    email: `dev@${hostname}`,
    image: null,
  }
}

/**
 * Wrap an auth check with local-mode fallback.
 * - When AUTH_ENABLED=false, always returns the local user.
 * - When AUTH_ENABLED=true, delegates to the real requireUser middleware.
 */
export async function withLocalModeFallback(
  request: Request,
  checkAuth: (req: Request) => Promise<
    { ok: true; user: AuthenticatedUser } | { ok: false; response: Response }
  >,
): Promise<
  { ok: true; user: AuthenticatedUser } | { ok: false; response: Response }
> {
  if (!isAuthEnabled()) {
    return { ok: true, user: getLocalUser() }
  }
  return checkAuth(request)
}
