import { NextResponse } from 'next/server'

import { getCapabilitySupplyChainSnapshot } from '@/server/v9/supply-chain'

import { parseSupplyChainQueryFromRequest, parseSupplyChainScopeFromRequest, requireSupplyChainEnabled } from '../../_shared'

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const query = parseSupplyChainQueryFromRequest(request)
  const disabled = requireSupplyChainEnabled({
    v8Federation: query.v8Federation ?? null,
    v9CapabilitySupplyChain: query.v9CapabilitySupplyChain ?? null,
  })
  if (disabled) return disabled

  const scope = parseSupplyChainScopeFromRequest(request)
  const resolvedParams = await params
  const snapshot = await getCapabilitySupplyChainSnapshot(scope, query)
  const capability = snapshot.capabilities.find((entry) => entry.id === resolvedParams.id)
  if (!capability) {
    return NextResponse.json({ error: 'Capability not found' }, { status: 404 })
  }
  return NextResponse.json({
    scope: snapshot.scope,
    capability,
  })
}
