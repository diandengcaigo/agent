import { NextResponse } from 'next/server'

import { validateIndustryPackInstallation } from '@/server/v8/industry-packs'

import { requireIndustryPacksEnabled, resolveIndustryPackContext } from '../../_shared'

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const disabled = requireIndustryPacksEnabled()
  if (disabled) return disabled

  const { slug } = await params
  const { organizationId, role } = resolveIndustryPackContext(req)
  const validation = validateIndustryPackInstallation({ organizationId, role, slug })
  return NextResponse.json({ validation })
}
