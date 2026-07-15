import { NextResponse } from 'next/server'

import { getFederatedExecutionSnapshot } from '@/server/v9/federated-execution'

import {
  parseFederatedExecutionQueryFromRequest,
  parseFederatedExecutionScopeFromRequest,
  requireFederatedExecutionEnabled,
} from './_shared'

export async function GET(request: Request) {
  const query = parseFederatedExecutionQueryFromRequest(request)
  const disabled = requireFederatedExecutionEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedExecution: query.v9FederatedExecution ?? null,
  })
  if (disabled) return disabled

  const scope = parseFederatedExecutionScopeFromRequest(request)
  const snapshot = await getFederatedExecutionSnapshot(scope, query)
  return NextResponse.json(snapshot)
}
