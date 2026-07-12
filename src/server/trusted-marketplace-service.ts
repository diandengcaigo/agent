import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'
import type { TrustedMarketplaceEntryRow } from '@/db/schema'

export interface TrustedMarketplaceSnapshot {
  endpoint: string
  title: string
  total: number
  signed: number
  certified: number
  revoked: number
  entries: Array<
    TrustedMarketplaceEntryRow & {
      isSigned: boolean
      isCertified: boolean
      isRevoked: boolean
    }
  >
}

export async function loadTrustedMarketplaceSnapshot(): Promise<TrustedMarketplaceSnapshot> {
  const entries = (await db.query.trustedMarketplaceEntries.findMany({
    orderBy: [desc(schema.trustedMarketplaceEntries.updatedAt)],
    limit: 200,
  })) as TrustedMarketplaceEntryRow[]

  const normalized = entries.map((entry) => ({
    ...entry,
    isSigned: entry.signatureStatus !== 'unsigned',
    isCertified: entry.certificationStatus === 'certified',
    isRevoked: entry.revocationStatus === 'revoked',
  }))

  return {
    endpoint: '/api/v7/trusted-marketplace',
    title: 'Trusted Marketplace runtime',
    total: normalized.length,
    signed: normalized.filter((entry) => entry.isSigned).length,
    certified: normalized.filter((entry) => entry.isCertified).length,
    revoked: normalized.filter((entry) => entry.isRevoked).length,
    entries: normalized,
  }
}
