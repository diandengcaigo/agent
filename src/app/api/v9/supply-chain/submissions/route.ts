import { NextResponse } from 'next/server'

import { getCapabilitySupplyChainSnapshot } from '@/server/v9/supply-chain'

import { parseSupplyChainQueryFromRequest, parseSupplyChainScopeFromRequest, requireSupplyChainEnabled } from '../_shared'

export async function GET(request: Request) {
  const query = parseSupplyChainQueryFromRequest(request)
  const disabled = requireSupplyChainEnabled({
    v8Federation: query.v8Federation ?? null,
    v9CapabilitySupplyChain: query.v9CapabilitySupplyChain ?? null,
  })
  if (disabled) return disabled

  const scope = parseSupplyChainScopeFromRequest(request)
  const snapshot = await getCapabilitySupplyChainSnapshot(scope, query)
  return NextResponse.json({
    scope: snapshot.scope,
    query: snapshot.query,
    summary: {
      submissions: snapshot.submissions.length,
      skills: snapshot.submissions.filter((item) => item.capabilityType === 'SKILL').length,
      industryPacks: snapshot.submissions.filter((item) => item.capabilityType === 'INDUSTRY_PACK').length,
    },
    submissions: snapshot.submissions,
  })
}
