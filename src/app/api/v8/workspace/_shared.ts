import { NextResponse } from 'next/server'

import { isWorkspaceEnabled } from '@/server/v8/workspace'

export type WorkspaceRole = 'viewer' | 'member' | 'admin' | 'owner'

export function resolveWorkspaceContext(req: Request): { organizationId: string; projectId: string | null; role: WorkspaceRole } {
  const url = new URL(req.url)
  return {
    organizationId: req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    projectId: req.headers.get('x-project-id') ?? url.searchParams.get('projectId'),
    role: normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role')),
  }
}

export function requireWorkspaceEnabled() {
  if (!isWorkspaceEnabled()) {
    return NextResponse.json({ error: 'Workspace capability is disabled' }, { status: 404 })
  }
  return null
}

function normalizeRole(value: string | null): WorkspaceRole {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
