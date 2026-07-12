import { desc } from 'drizzle-orm'

import { db, schema } from '@/db/client'

type TrustContractRow = {
  id: string
  trustDomainId: string
  policyName: string
  scope: string
  policyJson: string
  status: string
  expiresAt: number | null
  manualOverrideBy: string | null
  manualOverrideReason: string | null
  conflictNote: string | null
  createdAt: number
  updatedAt: number
}

export interface TrustContractSnapshot {
  endpoint: string
  title: string
  total: number
  expiringSoon: number
  conflicts: number
  contracts: Array<
    TrustContractRow & {
      policy: unknown
      expiresInDays: number | null
      trustDomainName: string | null
      trustDomainStatus: string | null
    }
  >
}

export async function loadTrustContractSnapshot(): Promise<TrustContractSnapshot> {
  const [contracts, domains] = await Promise.all([
    db.query.trustContracts.findMany({
      orderBy: [desc(schema.trustContracts.updatedAt)],
      limit: 200,
    }),
    db.query.trustDomains.findMany(),
  ])

  const domainById = new Map(domains.map((domain) => [domain.id, domain]))
  const now = Date.now()
  const normalized = (contracts as TrustContractRow[]).map((contract) => {
    const expiresInDays = contract.expiresAt == null ? null : Math.ceil((contract.expiresAt - now) / 86400000)
    return {
      ...contract,
      policy: parseJson(contract.policyJson),
      expiresInDays,
      trustDomainName: domainById.get(contract.trustDomainId)?.name ?? null,
      trustDomainStatus: domainById.get(contract.trustDomainId)?.status ?? null,
    }
  })

  return {
    endpoint: '/api/v7/trust-contract',
    title: 'Trust Contract runtime',
    total: normalized.length,
    expiringSoon: normalized.filter((contract) => contract.expiresInDays != null && contract.expiresInDays <= 14)
      .length,
    conflicts: normalized.filter((contract) => Boolean(contract.conflictNote)).length,
    contracts: normalized,
  }
}

function parseJson(value: string): unknown {
  try {
    return JSON.parse(value) as unknown
  } catch {
    return value
  }
}
