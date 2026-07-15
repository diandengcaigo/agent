import { NextResponse } from 'next/server'

import { getFederatedRecoveryRecord } from '@/server/v9/federated-execution'

import {
  parseFederatedExecutionQueryFromRequest,
  parseFederatedExecutionScopeFromRequest,
  requireFederatedExecutionEnabled,
} from '../../_shared'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, ctx: RouteContext) {
  const query = parseFederatedExecutionQueryFromRequest(request)
  const disabled = requireFederatedExecutionEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedExecution: query.v9FederatedExecution ?? null,
  })
  if (disabled) return disabled

  const { id } = await ctx.params
  const scope = parseFederatedExecutionScopeFromRequest(request)
  const recovery = await getFederatedRecoveryRecord(scope, id)
  if (!recovery) {
    return NextResponse.json({ error: 'Recovery record not found' }, { status: 404 })
  }
  return NextResponse.json({ recovery })
}
