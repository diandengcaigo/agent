import { NextResponse } from 'next/server'
import { z } from 'zod'

import { deactivateIndustryPack } from '@/server/v8/industry-packs'

import { requireIndustryPackInstallationEnabled, requireIndustryPackMutable, resolveIndustryPackContext } from '../../_shared'

const DeactivateBody = z.object({
  deactivatedBy: z.string().min(1).optional(),
})

export async function POST(
  req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const disabled = requireIndustryPackInstallationEnabled()
  if (disabled) return disabled

  const { slug } = await params
  const { organizationId, role } = resolveIndustryPackContext(req)
  const forbidden = requireIndustryPackMutable(role)
  if (forbidden) return forbidden

  const body = DeactivateBody.safeParse(await req.json().catch(() => ({})))
  if (!body.success) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }

  const installation = await deactivateIndustryPack({ organizationId, role, slug })
  return NextResponse.json({ installation })
}
