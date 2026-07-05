import { and, eq, lt } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newId } from '@/server/ids'

export interface SharedRateLimitInput {
  bucket: string
  clientKey: string
  windowMs?: number
  limit?: number
  now?: number
}

export interface SharedRateLimitDecision {
  allowed: boolean
  bucket: string
  clientKey: string
  windowStartedAt: number
  windowExpiresAt: number
  count: number
  limit: number
  remaining: number
}

const DEFAULT_BUCKET = 'api'
const DEFAULT_WINDOW_MS = 60_000
const DEFAULT_LIMIT = 600

export function consumeSharedRateLimit(input: SharedRateLimitInput): SharedRateLimitDecision {
  const bucket = normalizeRequired(input.bucket, 'bucket')
  const clientKey = normalizeRequired(input.clientKey, 'clientKey')
  const windowMs = normalizeWindowMs(input.windowMs)
  const limit = normalizeLimit(input.limit)
  const now = input.now ?? Date.now()
  const windowStartedAt = Math.floor(now / windowMs) * windowMs
  const windowExpiresAt = windowStartedAt + windowMs

  return db.transaction((tx) => {
    tx.delete(schema.apiRateLimits).where(lt(schema.apiRateLimits.windowExpiresAt, now)).run()

    const current = tx
      .select()
      .from(schema.apiRateLimits)
      .where(
        and(
          eq(schema.apiRateLimits.bucket, bucket),
          eq(schema.apiRateLimits.clientKey, clientKey),
          eq(schema.apiRateLimits.windowStartedAt, windowStartedAt),
        ),
      )
      .get()

    const nextCount = (current?.requestCount ?? 0) + 1
    const row = {
      id: current?.id ?? newId('rlm'),
      bucket,
      clientKey,
      windowStartedAt,
      windowExpiresAt,
      requestCount: nextCount,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
    }

    if (current) {
      tx
        .update(schema.apiRateLimits)
        .set({
          windowExpiresAt: row.windowExpiresAt,
          requestCount: row.requestCount,
          updatedAt: row.updatedAt,
        })
        .where(eq(schema.apiRateLimits.id, current.id))
        .run()
    } else {
      tx.insert(schema.apiRateLimits).values(row).run()
    }

    return {
      allowed: nextCount <= limit,
      bucket,
      clientKey,
      windowStartedAt,
      windowExpiresAt,
      count: nextCount,
      limit,
      remaining: Math.max(0, limit - nextCount),
    }
  })
}

export function normalizeRateLimitBucket(bucket?: string): string {
  return normalizeRequired(bucket ?? DEFAULT_BUCKET, 'bucket')
}

function normalizeWindowMs(windowMs?: number): number {
  const value = windowMs ?? DEFAULT_WINDOW_MS
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error('windowMs must be a positive integer')
  }
  return value
}

function normalizeLimit(limit?: number): number {
  const value = limit ?? DEFAULT_LIMIT
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error('limit must be a positive integer')
  }
  return value
}

function normalizeRequired(value: string, label: string): string {
  const trimmed = value.trim()
  if (!trimmed) {
    throw new Error(`rate limit ${label} is required`)
  }
  return trimmed
}
