// ============================================================================
// WP-B: API middleware to require authenticated user — production
// Extracts session from request cookies/headers
// Returns 401 if unauthenticated
// Injects ServiceContext (userId, orgId, role)
// ============================================================================

import { auth } from './auth-config'

export interface AuthenticatedUser {
  id: string
  role: string
  name?: string | null
  email?: string | null
  image?: string | null
}

export interface ServiceContext {
  userId: string
  orgId?: string
  role: string
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser
}

/**
 * Middleware: requires a valid session for the request.
 * Extracts the session from cookies/Authorization header.
 * - 401 if no session found
 * - Injects current user into request context
 */
export async function requireUser(_request?: Request): Promise<{
  ok: true
  user: AuthenticatedUser
  ctx: ServiceContext
} | { ok: false; response: Response }> {
  void _request
  try {
    const session = await auth()

    if (!session?.user) {
      return {
        ok: false,
        response: new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      }
    }

    const user: AuthenticatedUser = {
      id: session.user.id,
      role: session.user.role ?? 'user',
      name: session.user.name,
      email: session.user.email,
      image: session.user.image,
    }

    const ctx: ServiceContext = {
      userId: user.id,
      orgId: session.user.orgId,
      role: user.role,
    }

    return { ok: true, user, ctx }
  } catch {
    return {
      ok: false,
      response: new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      }),
    }
  }
}
