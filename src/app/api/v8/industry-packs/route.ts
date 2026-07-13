import { NextResponse } from 'next/server'

import { listIndustryPackCatalogView } from '@/server/v8/industry-packs'

import { requireIndustryPacksEnabled, resolveIndustryPackContext } from './_shared'

export async function GET(req: Request) {
  const disabled = requireIndustryPacksEnabled()
  if (disabled) return disabled

  const { organizationId, role } = resolveIndustryPackContext(req)
  const view = await listIndustryPackCatalogView({ organizationId, role })
  return NextResponse.json({ catalog: view.catalog, installations: view.installations })
}
