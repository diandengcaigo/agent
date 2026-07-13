import { NextResponse } from 'next/server'

import { getWorkspaceViewModel } from '@/server/v8/workspace'

import { requireWorkspaceEnabled, resolveWorkspaceContext } from './_shared'

export async function GET(req: Request) {
  const disabled = requireWorkspaceEnabled()
  if (disabled) return disabled

  const { organizationId, projectId, role } = resolveWorkspaceContext(req)
  const workspace = await getWorkspaceViewModel({ organizationId, projectId, role })
  return NextResponse.json({ workspace })
}
