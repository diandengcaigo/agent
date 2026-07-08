// ============================================================================
// WP-B: Quota service — cloud multi-tenant control plane
// Manages resource quotas (limit, consumption, checks) per tenant.
// ============================================================================

import { and, eq } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { newQuotaId } from '@/server/ids'

// ─── Resource Types ─────────────────────────────────────────

export const QUOTA_RESOURCE_TYPES = [
  'projects',
  'runs',
  'agents',
  'api_calls',
  'storage',
] as const

export type QuotaResourceType = (typeof QUOTA_RESOURCE_TYPES)[number]

// ─── Types ──────────────────────────────────────────────────

export interface Quota {
  id: string
  tenantId: string
  resource: QuotaResourceType
  /** Hard limit for this resource (-1 = unlimited) */
  limit: number
  /** Current usage count */
  used: number
  createdAt: number
  updatedAt: number
}

export interface SetQuotaInput {
  tenantId: string
  resource: QuotaResourceType
  /** -1 for unlimited */
  limit: number
}

// ─── Errors ─────────────────────────────────────────────────

export class QuotaServiceError extends Error {
  constructor(
    message: string,
    public readonly code:
      | 'QUOTA_NOT_FOUND'
      | 'QUOTA_EXCEEDED'
      | 'QUOTA_INVALID_RESOURCE'
      | 'QUOTA_INVALID_LIMIT',
  ) {
    super(message)
    this.name = 'QuotaServiceError'
  }
}

// ─── QuotaService ───────────────────────────────────────────

export class QuotaService {
  /**
   * Set (create or update) a quota for a tenant/resource pair.
   */
  setQuota(input: SetQuotaInput): Quota {
    const { tenantId, resource, limit } = input

    // Validate resource type
    if (!QUOTA_RESOURCE_TYPES.includes(resource)) {
      throw new QuotaServiceError(
        `Invalid resource type "${resource}". Must be one of: ${QUOTA_RESOURCE_TYPES.join(', ')}`,
        'QUOTA_INVALID_RESOURCE',
      )
    }

    // Validate limit
    if (limit < -1) {
      throw new QuotaServiceError(
        'Limit must be -1 (unlimited) or a non-negative integer',
        'QUOTA_INVALID_LIMIT',
      )
    }

    const now = Date.now()

    // Check if quota already exists for this tenant + resource
    const existing = db
      .select()
      .from(schema.quotas)
      .where(
        and(
          eq(schema.quotas.tenantId, tenantId),
          eq(schema.quotas.resource, resource),
        ),
      )
      .get()

    if (existing) {
      // Update existing quota
      db.update(schema.quotas)
        .set({
          limit,
          updatedAt: now,
        })
        .where(eq(schema.quotas.id, existing.id))
        .run()

      return this.getQuota(tenantId, resource)
    }

    // Create new quota entry
    const id = newQuotaId()

    db.insert(schema.quotas).values({
      id,
      tenantId,
      resource,
      limit,
      used: 0,
      createdAt: now,
      updatedAt: now,
    }).run()

    return this.getQuota(tenantId, resource)
  }

  /**
   * Get the current quota for a tenant/resource pair.
   * Returns a default quota if none is explicitly configured.
   */
  getQuota(tenantId: string, resource: QuotaResourceType): Quota {
    const row = db
      .select()
      .from(schema.quotas)
      .where(
        and(
          eq(schema.quotas.tenantId, tenantId),
          eq(schema.quotas.resource, resource),
        ),
      )
      .get()

    if (!row) {
      // Return sensible defaults when no explicit quota is configured
      const defaults: Record<QuotaResourceType, number> = {
        projects: 5,
        runs: 10,
        agents: 3,
        api_calls: 1000,
        storage: 1_073_741_824, // 1 GB in bytes
      }

      return {
        id: '',
        tenantId,
        resource,
        limit: defaults[resource],
        used: 0,
        createdAt: 0,
        updatedAt: 0,
      }
    }

    return row as Quota
  }

  /**
   * Check if a tenant has enough remaining quota for a resource.
   * Returns true if the tenant can consume `amount` more units.
   */
  checkQuota(
    tenantId: string,
    resource: QuotaResourceType,
    amount: number = 1,
  ): boolean {
    const quota = this.getQuota(tenantId, resource)

    // -1 means unlimited
    if (quota.limit === -1) {
      return true
    }

    return quota.used + amount <= quota.limit
  }

  /**
   * Consume (increment usage of) a resource for a tenant.
   * Throws QUOTA_EXCEEDED if the consumption would exceed the limit.
   */
  consumeQuota(
    tenantId: string,
    resource: QuotaResourceType,
    amount: number = 1,
  ): Quota {
    const quota = this.getQuota(tenantId, resource)

    // -1 means unlimited — just track usage but don't enforce
    if (quota.limit === -1) {
      const now = Date.now()

      if (quota.id) {
        // Update existing
        db.update(schema.quotas)
          .set({
            used: quota.used + amount,
            updatedAt: now,
          })
          .where(eq(schema.quotas.id, quota.id))
          .run()
      } else {
        // Create new
        const id = newQuotaId()
        db.insert(schema.quotas).values({
          id,
          tenantId,
          resource,
          limit: -1,
          used: amount,
          createdAt: now,
          updatedAt: now,
        }).run()
      }

      return this.getQuota(tenantId, resource)
    }

    // Check if consumption would exceed limit
    if (quota.used + amount > quota.limit) {
      throw new QuotaServiceError(
        `Quota exceeded for resource "${resource}" on tenant ${tenantId}: ` +
          `${quota.used}/${quota.limit} used, tried to consume ${amount} more`,
        'QUOTA_EXCEEDED',
      )
    }

    const now = Date.now()

    if (quota.id) {
      // Update existing
      db.update(schema.quotas)
        .set({
          used: quota.used + amount,
          updatedAt: now,
        })
        .where(eq(schema.quotas.id, quota.id))
        .run()
    } else {
      // Create new
      const id = newQuotaId()
      db.insert(schema.quotas).values({
        id,
        tenantId,
        resource,
        limit: quota.limit,
        used: amount,
        createdAt: now,
        updatedAt: now,
      }).run()
    }

    return this.getQuota(tenantId, resource)
  }
}
