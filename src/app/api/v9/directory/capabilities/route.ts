import { NextResponse } from 'next/server'

import { getFederatedDirectorySnapshot } from '@/server/v9/directory'

import { parseDirectoryQueryFromRequest, parseDirectoryScopeFromRequest, requireDirectoryEnabled } from '../_shared'

export async function GET(request: Request) {
  const query = parseDirectoryQueryFromRequest(request)
  const disabled = requireDirectoryEnabled({
    v8Federation: query.v8Federation ?? null,
    v9FederatedDirectory: query.v9FederatedDirectory ?? null,
  })
  if (disabled) return disabled

  const scope = parseDirectoryScopeFromRequest(request)
  const snapshot = await getFederatedDirectorySnapshot(scope, query)
  return NextResponse.json({
    summary: snapshot.summary,
    capabilities: snapshot.capabilities,
    selectedCapability: snapshot.selectedCapability,
    facets: snapshot.facets,
  })
}
