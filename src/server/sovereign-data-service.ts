import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { SovereignDataPolicyRow } from '@/db/schema'

export interface SovereignDataSnapshot {
  endpoint: string
  title: string
  total: number
  residencyLocked: number
  deletionGated: number
  exportBlocked: number
  policies: Array<
    SovereignDataPolicyRow & {
      exportAllowedFlag: boolean
      retentionWindowLabel: string
      residencyLabel: string
    }
  >
}

export async function loadSovereignDataSnapshot(): Promise<SovereignDataSnapshot> {
  const policies = (await db.query.sovereignDataPolicies.findMany({
    orderBy: [desc(schema.sovereignDataPolicies.updatedAt)],
    limit: 200,
  })) as SovereignDataPolicyRow[]

  const normalized = policies.map((policy) => ({
    ...policy,
    exportAllowedFlag: policy.exportAllowed === 1,
    retentionWindowLabel: `${policy.retentionDays} day(s)`,
    residencyLabel: `${policy.residencyRegion} / ${policy.dataDomain}`,
  }))

  return {
    endpoint: '/api/v7/sovereign-data',
    title: 'Sovereign Data runtime',
    total: normalized.length,
    residencyLocked: normalized.length,
    deletionGated: normalized.filter((policy) => policy.deletionMode !== 'automatic').length,
    exportBlocked: normalized.filter((policy) => !policy.exportAllowedFlag).length,
    policies: normalized,
  }
}
