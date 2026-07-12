import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { MultiClusterSiteRow } from '@/db/schema'

export interface MultiClusterSnapshot {
  endpoint: string
  title: string
  total: number
  ready: number
  drifted: number
  degraded: number
  sites: Array<
    MultiClusterSiteRow & {
      drifted: boolean
      healthyReplicas: boolean
      placementLabel: string
    }
  >
}

export async function loadMultiClusterSnapshot(): Promise<MultiClusterSnapshot> {
  const sites = (await db.query.multiClusterSites.findMany({
    orderBy: [desc(schema.multiClusterSites.updatedAt)],
    limit: 200,
  })) as MultiClusterSiteRow[]

  const normalized = sites.map((site) => ({
    ...site,
    drifted: site.driftStatus !== 'synced',
    healthyReplicas: site.currentReplicas >= site.desiredReplicas,
    placementLabel: `${site.region} · ${site.provider}`,
  }))

  return {
    endpoint: '/api/v7/multi-cluster',
    title: 'Multi-Cluster runtime',
    total: normalized.length,
    ready: normalized.filter((site) => site.status === 'ready').length,
    drifted: normalized.filter((site) => site.drifted).length,
    degraded: normalized.filter((site) => site.status !== 'ready').length,
    sites: normalized,
  }
}
