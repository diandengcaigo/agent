import { NextResponse } from 'next/server'

import { getCommercializationView } from '@/server/v8/commercialization'

import { parseCommercializationScopeFromRequest, requireCommercializationEnabled } from './_shared'

export async function GET(request: Request) {
  const disabled = requireCommercializationEnabled()
  if (disabled) return disabled

  try {
    const scope = parseCommercializationScopeFromRequest(request)
    const view = await getCommercializationView(scope)
    return NextResponse.json({ view })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to load commercialization view' },
      { status: 400 },
    )
  }
}
