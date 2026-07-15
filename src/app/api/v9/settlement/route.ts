import { NextResponse } from 'next/server'

import { getPartnerSettlementSnapshot } from '@/server/v9/partner-settlement'

import {
  handlePartnerSettlementRouteError,
  parsePartnerSettlementQueryFromRequest,
  requirePartnerSettlementEnabled,
  resolvePartnerSettlementScopeFromRequest,
} from './_shared'

export async function GET(request: Request) {
  try {
    const query = parsePartnerSettlementQueryFromRequest(request)
    const disabled = requirePartnerSettlementEnabled({
      v8Commercialization: query.v8Commercialization ?? null,
      v8Federation: query.v8Federation ?? null,
      v9PartnerSettlement: query.v9PartnerSettlement ?? null,
    })
    if (disabled) return disabled

    const scopeResolution = resolvePartnerSettlementScopeFromRequest(request)
    if (scopeResolution.error || !scopeResolution.scope) {
      return scopeResolution.error ?? NextResponse.json({ error: 'Invalid settlement scope' }, { status: 400 })
    }

    const snapshot = await getPartnerSettlementSnapshot(scopeResolution.scope, query)
    return NextResponse.json(snapshot)
  } catch (error) {
    return handlePartnerSettlementRouteError(error)
  }
}
