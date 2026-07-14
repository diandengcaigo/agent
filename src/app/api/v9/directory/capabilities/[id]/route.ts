import { NextResponse } from 'next/server'

import { getFederatedDirectorySnapshot } from '@/server/v9/directory'

import { parseDirectoryScopeFromRequest, requireDirectoryEnabled } from '../../_shared'

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const query = new URL(request.url).searchParams
  const disabled = requireDirectoryEnabled({
    v8Federation: query.get('v8Federation'),
    v9FederatedDirectory: query.get('v9FederatedDirectory'),
  })
  if (disabled) return disabled

  const scope = parseDirectoryScopeFromRequest(request)
  const { id } = await ctx.params
  const snapshot = await getFederatedDirectorySnapshot(scope, { capabilityId: id })
  if (!snapshot.selectedCapability) {
    return NextResponse.json({ error: 'Capability not found' }, { status: 404 })
  }
  return NextResponse.json({ capability: snapshot.selectedCapability })
}
