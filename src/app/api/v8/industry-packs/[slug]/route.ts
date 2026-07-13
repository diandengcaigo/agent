import { NextResponse } from 'next/server'

import { getIndustryPack, getIndustryPackInstallation } from '@/server/v8/industry-packs'

import { requireIndustryPacksEnabled, resolveIndustryPackContext } from '../_shared'

export async function GET(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const disabled = requireIndustryPacksEnabled()
  if (disabled) return disabled

  const { slug } = await params
  const { organizationId, role } = resolveIndustryPackContext(req)
  const pack = getIndustryPack(slug)
  if (!pack) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 })
  }

  const installation = await getIndustryPackInstallation(organizationId, slug, role)
  return NextResponse.json({ pack, installation })
}
