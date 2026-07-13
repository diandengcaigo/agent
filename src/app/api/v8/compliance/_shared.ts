import { NextResponse } from 'next/server'

import { isComplianceEnabled } from '@/server/v8/compliance'

export type ComplianceRole = 'viewer' | 'member' | 'admin' | 'owner'

export function resolveComplianceContext(req: Request): { organizationId: string; role: ComplianceRole } {
  const url = new URL(req.url)
  return {
    organizationId: req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role')),
  }
}

export function requireComplianceEnabled() {
  if (!isComplianceEnabled()) {
    return NextResponse.json({ error: 'Compliance capability is disabled' }, { status: 404 })
  }
  return null
}

export function requireNonViewer(role: ComplianceRole) {
  if (role === 'viewer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}

function normalizeRole(value: string | null): ComplianceRole {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
