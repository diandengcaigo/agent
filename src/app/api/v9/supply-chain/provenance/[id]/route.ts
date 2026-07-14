import { NextResponse } from 'next/server'

import { getSupplyChainProvenanceRecord } from '@/server/v9/supply-chain'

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
  const provenance = await getSupplyChainProvenanceRecord(scope, resolvedParams.id)
  if (!provenance) {
    return NextResponse.json({ error: 'Provenance record not found' }, { status: 404 })
  }
  return NextResponse.json(provenance)
}
