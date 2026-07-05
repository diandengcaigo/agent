import { lookup } from 'node:dns/promises'
import { isIPv4, isIPv6 } from 'node:net'

import { z } from 'zod'

import type { ToolDef } from './types'

// ─── SSRF protection ──────────────────────────────────────────

const PRIVATE_V4_RANGES = [
  { start: [10, 0, 0, 0], end: [10, 255, 255, 255], label: '10.0.0.0/8' },
  { start: [172, 16, 0, 0], end: [172, 31, 255, 255], label: '172.16.0.0/12' },
  { start: [192, 168, 0, 0], end: [192, 168, 255, 255], label: '192.168.0.0/16' },
  { start: [127, 0, 0, 0], end: [127, 255, 255, 255], label: '127.0.0.0/8' },
  { start: [0, 0, 0, 0], end: [0, 255, 255, 255], label: '0.0.0.0/8' },
  { start: [100, 64, 0, 0], end: [100, 127, 255, 255], label: '100.64.0.0/10 (CGNAT)' },
  { start: [169, 254, 0, 0], end: [169, 254, 255, 255], label: '169.254.0.0/16 (link-local)' },
  { start: [198, 18, 0, 0], end: [198, 19, 255, 255], label: '198.18.0.0/15 (benchmark)' },
]

const PRIVATE_V6_PREFIXES = [
  'fc00::/7',   // Unique local
  'fe80::/10',  // Link-local
  '::1/128',    // Loopback
  '::/128',     // Unspecified
]

function ipv4ToInt(octets: number[]): number {
  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0
}

function isPrivateIPv4(address: string): boolean {
  if (!isIPv4(address)) return false
  const octets = address.split('.').map(Number)
  const addrInt = ipv4ToInt(octets)
  for (const range of PRIVATE_V4_RANGES) {
    const start = ipv4ToInt(range.start)
    const end = ipv4ToInt(range.end)
    if (addrInt >= start && addrInt <= end) return true
  }
  return false
}

function isPrivateIPv6(address: string): boolean {
  if (!isIPv6(address)) return false
  const lower = address.toLowerCase()
  if (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) {
    return true
  }
  return false
}

function isPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  // Known loopback/local hostnames
  if (lower === 'localhost' || lower === 'localhost.localdomain' || lower === 'local' || lower.endsWith('.local')) {
    return true
  }
  // IPv4/IPv6 literals in hostname
  if (isIPv4(hostname) || isIPv6(hostname)) {
    return isPrivateIPv4(hostname) || isPrivateIPv6(hostname)
  }
  return false
}

async function resolveAndCheckSSRF(hostname: string): Promise<string | null> {
  // Fast path: hostname is already a private literal
  if (isPrivateHostname(hostname)) {
    return `SSRF blocked: hostname '${hostname}' resolves to a private/internal address`
  }

  // Resolve DNS and check each address
  try {
    const addresses = await lookup(hostname, { all: true })
    for (const entry of addresses) {
      if (entry.family === 4 && isPrivateIPv4(entry.address)) {
        return `SSRF blocked: '${hostname}' resolves to private address ${entry.address}`
      }
      if (entry.family === 6 && isPrivateIPv6(entry.address)) {
        return `SSRF blocked: '${hostname}' resolves to private address ${entry.address}`
      }
    }
  } catch {
    return `SSRF blocked: unable to resolve hostname '${hostname}'`
  }

  return null
}

// ─── Constants ────────────────────────────────────────────────

const MAX_RESPONSE_BYTES = 5 * 1024 * 1024 // 5 MB
const DEFAULT_TIMEOUT_MS = 30_000
const MAX_TIMEOUT_MS = 120_000

// ─── Schema ───────────────────────────────────────────────────

const ArgsSchema = z.object({
  url: z
    .string()
    .min(1)
    .refine(
      (v) => {
        try {
          const parsed = new URL(v)
          return parsed.protocol === 'http:' || parsed.protocol === 'https:'
        } catch {
          return false
        }
      },
      { message: 'URL must start with http:// or https://' },
    ),
  timeoutMs: z.number().int().positive().max(MAX_TIMEOUT_MS).default(DEFAULT_TIMEOUT_MS),
  headers: z.record(z.string(), z.string()).optional(),
})

// ─── Tool definition ──────────────────────────────────────────

export const webFetchTool: ToolDef = {
  name: 'web_fetch',
  description:
    'Fetch the contents of a URL (HTTP/HTTPS only) and return the response body as text. '
    + 'Useful for reading API responses, documentation pages, or any web content. '
    + 'SSRF-protected: blocks private/internal network addresses. '
    + 'Maximum response size: 5 MB. Default timeout: 30 s, max: 120 s.',
  parameters: {
    type: 'object',
    required: ['url'],
    properties: {
      url: {
        type: 'string',
        description: 'The URL to fetch (http:// or https:// only)',
      },
      timeoutMs: {
        type: 'integer',
        description: 'Timeout in milliseconds (default: 30000, max: 120000)',
        default: DEFAULT_TIMEOUT_MS,
      },
      headers: {
        type: 'object',
        description: 'Optional HTTP headers to include in the request (e.g., Authorization, Accept)',
        additionalProperties: { type: 'string' },
      },
    },
  },
  async handler(args, ctx) {
    const parsed = ArgsSchema.safeParse(args)
    if (!parsed.success) {
      return { ok: false, error: `Invalid args: ${parsed.error.message}` }
    }

    const { url, timeoutMs, headers } = parsed.data

    // Parse URL for validation
    let parsedUrl: URL
    try {
      parsedUrl = new URL(url)
    } catch {
      return { ok: false, error: `Invalid URL: ${url}` }
    }

    // SSRF check
    const ssrfError = await resolveAndCheckSSRF(parsedUrl.hostname)
    if (ssrfError) {
      return { ok: false, error: ssrfError }
    }

    // Create abort controller with timeout
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), timeoutMs)

    // Forward abort from context
    const onCtxAbort = () => {
      clearTimeout(timeout)
      controller.abort()
    }
    if (ctx.abortSignal.aborted) {
      clearTimeout(timeout)
      return { ok: false, error: 'Request aborted' }
    }
    ctx.abortSignal.addEventListener('abort', onCtxAbort, { once: true })

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'AgentHub-web-fetch/1.0',
          ...headers,
        },
        redirect: 'follow',
      })

      if (!response.ok) {
        const status = response.status
        const statusText = response.statusText
        return {
          ok: false,
          error: `HTTP ${status} ${statusText}${status === 429 ? ' (rate limited)' : ''}`,
        }
      }

      // Read response with size limit
      const contentType = response.headers.get('content-type') ?? ''
      const isText = contentType.startsWith('text/') || contentType.includes('json') || contentType.includes('xml') || contentType.includes('yaml') || contentType.includes('html')

      const reader = response.body?.getReader()
      if (!reader) {
        return { ok: false, error: 'Response body is not readable' }
      }

      const chunks: Uint8Array[] = []
      let totalBytes = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        totalBytes += value.length
        if (totalBytes > MAX_RESPONSE_BYTES) {
          reader.cancel()
          const truncated = Buffer.concat(chunks).toString('utf-8')
          return {
            ok: true,
            value: {
              url,
              contentType,
              truncated: true,
              content: truncated + `\n\n[... Response truncated at ${MAX_RESPONSE_BYTES / 1024 / 1024} MB limit]`,
            },
          }
        }
        chunks.push(value)
      }

      const raw = Buffer.concat(chunks)
      const content = raw.toString('utf-8')

      return {
        ok: true,
        value: {
          url,
          contentType,
          truncated: false,
          content: isText ? content : `[Binary content (${contentType}) — ${raw.length} bytes, not displayed as text]`,
        },
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { ok: false, error: 'Request timed out or was aborted' }
      }
      const message = err instanceof Error ? err.message : String(err)
      return { ok: false, error: `Fetch failed: ${message}` }
    } finally {
      clearTimeout(timeout)
      ctx.abortSignal.removeEventListener('abort', onCtxAbort)
    }
  },
}
