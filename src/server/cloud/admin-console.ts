// ============================================================================
// WP-B: Admin console — cloud multi-tenant control plane
// Management views: tenant overview, usage dashboard, quota management.
// ============================================================================

import { eq, sql } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import { TenantService, type Tenant } from '@/server/cloud/tenant-service'
import {
  QuotaService,
  QUOTA_RESOURCE_TYPES,
  type Quota,
  type QuotaResourceType,
} from '@/server/cloud/quota-service'

// ─── Singleton service instances ────────────────────────────

const tenantService = new TenantService()
const quotaService = new QuotaService()

// ─── Types ──────────────────────────────────────────────────

export interface TenantWithQuota extends Tenant {
  quotas: Record<QuotaResourceType, Quota>
}

export interface UsageSummary {
  tenantId: string
  tenantName: string
  tenantSlug: string
  totalProjects: number
  totalRuns: number
  totalAgents: number
  apiCallsUsed: number
  storageUsed: number
}

export interface QuotaOverview {
  resource: QuotaResourceType
  limit: number
  used: number
  remaining: number
  usagePercent: number
}

// ─── AdminConsole ───────────────────────────────────────────

export class AdminConsole {
  /**
   * List all tenants with their quota overview.
   * Intended for super_admin view.
   */
  listTenantsWithQuotas(): TenantWithQuota[] {
    const tenants = tenantService.listTenants()

    return tenants.map((tenant) => {
      const quotas: Record<string, Quota> = {}

      for (const resource of QUOTA_RESOURCE_TYPES) {
        quotas[resource] = quotaService.getQuota(tenant.id, resource)
      }

      return {
        ...tenant,
        quotas: quotas as Record<QuotaResourceType, Quota>,
      }
    })
  }

  /**
   * Get a detailed view of a single tenant.
   */
  getTenantDetail(tenantId: string): TenantWithQuota {
    const tenant = tenantService.getTenant(tenantId)
    const quotas: Record<string, Quota> = {}

    for (const resource of QUOTA_RESOURCE_TYPES) {
      quotas[resource] = quotaService.getQuota(tenant.id, resource)
    }

    return {
      ...tenant,
      quotas: quotas as Record<QuotaResourceType, Quota>,
    }
  }

  /**
   * Get usage summary for a tenant, aggregating data from various tables.
   * Uses the SQLite database to count projects, runs, agents, etc.
   */
  getUsageSummary(tenantId: string): UsageSummary {
    const tenant = tenantService.getTenant(tenantId)
    const quota = quotaService.getQuota(tenantId, 'api_calls')

    // Count projects for this tenant (using orgId field on projects table)
    const projectCount = db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.projects)
      .where(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        eq((schema.projects as any).orgId, tenantId),
      )
      .get()

    // Count runs for this tenant (using orgId field on runs table)
    const runCount = db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.agentRuns)
      .where(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        eq((schema.agentRuns as any).orgId, tenantId),
      )
      .get()

    // Count agents for this tenant
    const agentCount = db
      .select({ count: sql<number>`COUNT(*)` })
      .from(schema.agents)
      .get()

    return {
      tenantId: tenant.id,
      tenantName: tenant.name,
      tenantSlug: tenant.slug,
      totalProjects: projectCount?.count ?? 0,
      totalRuns: runCount?.count ?? 0,
      totalAgents: agentCount?.count ?? 0,
      apiCallsUsed: quota.used,
      storageUsed: 0, // Storage tracking requires a separate mechanism
    }
  }

  /**
   * Get quota overview for a tenant — limit, used, remaining, and percentage.
   */
  getQuotaOverview(tenantId: string): QuotaOverview[] {
    return QUOTA_RESOURCE_TYPES.map((resource) => {
      const quota = quotaService.getQuota(tenantId, resource)
      const remaining =
        quota.limit === -1 ? Infinity : Math.max(0, quota.limit - quota.used)
      const usagePercent =
        quota.limit === -1
          ? 0
          : quota.limit > 0
            ? Math.round((quota.used / quota.limit) * 100)
            : 0

      return {
        resource,
        limit: quota.limit,
        used: quota.used,
        remaining,
        usagePercent,
      }
    })
  }

  /**
   * Update a tenant's resource quota.
   */
  setTenantQuota(
    tenantId: string,
    resource: QuotaResourceType,
    limit: number,
  ): Quota {
    // Verify tenant exists
    tenantService.getTenant(tenantId)

    return quotaService.setQuota({ tenantId, resource, limit })
  }

  /**
   * Get a system-wide overview for super admins.
   * Returns aggregate usage across all tenants.
   */
  getSystemOverview(): {
    totalTenants: number
    totalProjects: number
    totalRuns: number
    tenants: UsageSummary[]
  } {
    const tenants = tenantService.listTenants()
    const tenantSummaries = tenants.map((t) => this.getUsageSummary(t.id))

    const totalProjects = tenantSummaries.reduce(
      (sum, t) => sum + t.totalProjects,
      0,
    )
    const totalRuns = tenantSummaries.reduce((sum, t) => sum + t.totalRuns, 0)

    return {
      totalTenants: tenants.length,
      totalProjects,
      totalRuns,
      tenants: tenantSummaries,
    }
  }
}
