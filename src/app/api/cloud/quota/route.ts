import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import {
  QuotaService,
  QUOTA_RESOURCE_TYPES,
  QuotaServiceError,
} from '@/server/cloud/quota-service'

const quotaService = new QuotaService()

// GET /api/cloud/quota — get quota for a tenant
// Query params: tenantId (required), resource (optional — returns all if omitted)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const tenantId = searchParams.get('tenantId')?.trim()
    if (!tenantId) {
      return NextResponse.json({ error: 'Missing tenantId query parameter' }, { status: 400 })
    }

    const resource = searchParams.get('resource')?.trim()

    if (resource) {
      if (!QUOTA_RESOURCE_TYPES.includes(resource as typeof QUOTA_RESOURCE_TYPES[number])) {
        return NextResponse.json(
          { error: `Invalid resource type. Must be one of: ${QUOTA_RESOURCE_TYPES.join(', ')}` },
          { status: 400 },
        )
      }
      const quota = quotaService.getQuota(tenantId, resource as typeof QUOTA_RESOURCE_TYPES[number])
      return NextResponse.json({ quota })
    }

    // Return all resource quotas for this tenant
    const quotas = QUOTA_RESOURCE_TYPES.map((r) =>
      quotaService.getQuota(tenantId, r),
    )
    return NextResponse.json({ quotas })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const SetQuotaBody = z.object({
  tenantId: z.string().min(1),
  resource: z.enum(QUOTA_RESOURCE_TYPES),
  limit: z.number().int().min(-1),
})

// POST /api/cloud/quota — set (create or update) a quota for a tenant/resource pair
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = SetQuotaBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const quota = quotaService.setQuota({
      tenantId: parsed.data.tenantId,
      resource: parsed.data.resource,
      limit: parsed.data.limit,
    })
    return NextResponse.json({ quota }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof QuotaServiceError &&
      (err.code === 'QUOTA_INVALID_RESOURCE' || err.code === 'QUOTA_INVALID_LIMIT')
        ? 400
        : 500
    return NextResponse.json({ error: message }, { status })
  }
}
