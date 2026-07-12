import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { FederatedMeshRouteRow, TrustDomainRow } from '@/db/schema'

export interface AutoRouterSnapshot {
  endpoint: string
  title: string
  total: number
  active: number
  manual: number
  failed: number
  routes: Array<
    FederatedMeshRouteRow & {
      sourceDomainName: string | null
      targetDomainName: string | null
      pathLabel: string
      isAutoEnabled: boolean
      isManualOverride: boolean
      isFailed: boolean
    }
  >
}

export async function loadAutoRouterSnapshot(): Promise<AutoRouterSnapshot> {
  const [domains, routes] = await Promise.all([
    db.query.trustDomains.findMany({
      orderBy: [desc(schema.trustDomains.updatedAt)],
      limit: 50,
    }),
    db.query.federatedMeshRoutes.findMany({
      orderBy: [desc(schema.federatedMeshRoutes.updatedAt)],
      limit: 200,
    }),
  ])

  const domainNameById = new Map((domains as TrustDomainRow[]).map((domain) => [domain.id, domain.name]))

  const normalized = (routes as FederatedMeshRouteRow[]).map((route) => {
    const sourceDomainName = domainNameById.get(route.sourceDomainId) ?? null
    const targetDomainName = domainNameById.get(route.targetDomainId) ?? null
    const isAutoEnabled = route.routingMode !== 'manual'
    const isManualOverride = route.routingMode === 'manual'
    const isFailed = route.status === 'failed'

    return {
      ...route,
      sourceDomainName,
      targetDomainName,
      pathLabel: `${sourceDomainName ?? route.sourceDomainId} → ${targetDomainName ?? route.targetDomainId}`,
      isAutoEnabled,
      isManualOverride,
      isFailed,
    }
  })

  return {
    endpoint: '/api/v7/auto-router',
    title: 'Auto Router runtime',
    total: normalized.length,
    active: normalized.filter((route) => route.isAutoEnabled && route.status === 'active').length,
    manual: normalized.filter((route) => route.isManualOverride).length,
    failed: normalized.filter((route) => route.isFailed).length,
    routes: normalized,
  }
}
