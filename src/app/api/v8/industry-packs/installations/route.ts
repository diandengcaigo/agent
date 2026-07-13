import { NextResponse } from 'next/server'

import { listIndustryPackInstallations } from '@/server/v8/industry-packs'

import { requireIndustryPacksEnabled, resolveIndustryPackContext } from '../_shared'

export async function GET(req: Request) {
  const disabled = requireIndustryPacksEnabled()
  if (disabled) return disabled

  const { organizationId, role } = resolveIndustryPackContext(req)
  const installations = await listIndustryPackInstallations(organizationId, role)
  return NextResponse.json({ installations })
}
