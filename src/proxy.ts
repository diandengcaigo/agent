import { NextRequest, NextResponse } from 'next/server'

import { normalizeRateLimitBucket, consumeSharedRateLimit } from '@/server/rate-limit-service'

// ─── Origin / Referer whitelist (mirrors mobile-cors.ts) ─────────────────────

const BUILTIN_ORIGINS = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'https://localhost',
  'http://localhost',
])

/** Match http(s)://localhost, 127.0.0.1, or [::1] with optional port */
const LOCAL_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/

/** Match common container / dev hostnames with optional port */
const CONTAINER_ORIGIN_RE = /^https?:\/\/(host\.docker\.internal|host\.containers\.internal)(:\d+)?$/

function isAllowedOrigin(origin: string): boolean {
  if (BUILTIN_ORIGINS.has(origin)) return true
  if (LOCAL_ORIGIN_RE.test(origin)) return true
  if (CONTAINER_ORIGIN_RE.test(origin)) return true

  // Custom origins via environment variable (comma-separated)
  const configured = process.env.AGENTHUB_MOBILE_ALLOWED_ORIGINS
  if (!configured) return false
  return configured
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .includes(origin)
}

function isAllowedReferer(referer: string): boolean {
  try {
    const url = new URL(referer)
    const host = url.hostname
    if (host === 'localhost' || host === '127.0.0.1') return true
    if (url.protocol === 'capacitor:' || url.protocol === 'ionic:') return true
    if (host === 'host.docker.internal' || host === 'host.containers.internal') return true
    return false
  } catch {
    return false
  }
}

// ─── Rate limit key ─────────────────────────────────────────────────────────

const TRUST_PROXY_HEADERS = process.env.AGENTHUB_TRUST_PROXY_HEADERS === 'true'

function getRateLimitClientKey(req: NextRequest): string {
  if (!TRUST_PROXY_HEADERS) return 'global'

  const forwarded = req.headers.get('x-forwarded-for')
  if (forwarded) {
    return forwarded.split(',')[0].trim() || 'global'
  }
  const realIp = req.headers.get('x-real-ip')
  if (realIp) return realIp
  return 'global'
}

// ─── Proxy ──────────────────────────────────────────────────────────────────

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl
  const method = req.method

  const isApiRoute = pathname.startsWith('/api/')
  const isSse = pathname === '/api/stream' || pathname.startsWith('/api/stream/')
  const isOptions = method === 'OPTIONS'
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE'

  // ── Rate limiting ──────────────────────────────────────────────────────
  // Skip for SSE endpoints and CORS preflight requests
  if (isApiRoute && !isSse && !isOptions) {
    const clientKey = getRateLimitClientKey(req)
    const decision = consumeSharedRateLimit({
      bucket: normalizeRateLimitBucket('api'),
      clientKey,
    })
    if (!decision.allowed) {
      return NextResponse.json({ error: 'rate_limit_exceeded' }, { status: 429 })
    }
  }

  // ── CSRF origin / referer validation ──────────────────────────────────
  // Applies to mutating requests on API routes (POST, PUT, PATCH, DELETE)
  if (isApiRoute && isMutating) {
    const origin = req.headers.get('origin')
    const referer = req.headers.get('referer')

    if (origin) {
      if (!isAllowedOrigin(origin)) {
        return NextResponse.json({ error: 'forbidden' }, { status: 403 })
      }
    } else if (referer) {
      if (!isAllowedReferer(referer)) {
        return NextResponse.json({ error: 'forbidden' }, { status: 403 })
      }
    } else {
      // No origin and no referer — reject
      return NextResponse.json({ error: 'forbidden' }, { status: 403 })
    }
  }

  return NextResponse.next()
}

// ─── Matcher: only invoke proxy on API routes ───────────────────────────────

export const config = {
  matcher: '/api/:path*',
}
