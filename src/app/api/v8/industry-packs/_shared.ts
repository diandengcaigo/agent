import { NextResponse } from 'next/server'

import { isIndustryPackInstallationEnabled, isIndustryPacksEnabled } from '@/server/v8/industry-packs'

export type IndustryPackRole = 'viewer' | 'member' | 'admin' | 'owner'

export function resolveIndustryPackContext(
  req: Request,
): { organizationId: string; role: IndustryPackRole } {
  const url = new URL(req.url)
  return {
    organizationId: req.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    role: normalizeRole(req.headers.get('x-org-role') ?? url.searchParams.get('role')),
  }
}

export function requireIndustryPacksEnabled() {
  if (!isIndustryPacksEnabled()) {
    return NextResponse.json({ error: 'Industry packs capability is disabled' }, { status: 404 })
  }
  return null
}

export function requireIndustryPackInstallationEnabled() {
  if (!isIndustryPacksEnabled()) {
    return NextResponse.json({ error: 'Industry packs capability is disabled' }, { status: 404 })
  }
  if (!isIndustryPackInstallationEnabled()) {
    return NextResponse.json({ error: 'Industry pack installation is disabled' }, { status: 404 })
  }
  return null
}

export function requireIndustryPackMutable(role: IndustryPackRole) {
  if (role === 'viewer') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  return null
}

function normalizeRole(value: string | null): IndustryPackRole {
  if (value === 'viewer' || value === 'member' || value === 'admin' || value === 'owner') return value
  return 'member'
}
