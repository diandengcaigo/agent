import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

import { TenantService, TenantServiceError } from '@/server/cloud/tenant-service'

const tenantService = new TenantService()

// GET /api/cloud/tenants — list all tenants
export async function GET() {
  try {
    const tenants = tenantService.listTenants()
    return NextResponse.json({ tenants })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

const CreateTenantBody = z.object({
  name: z.string().min(1).max(128),
  ownerId: z.string().min(1),
  slug: z.string().min(1).max(64).optional(),
})

// POST /api/cloud/tenants — create a new tenant
export async function POST(req: NextRequest) {
  const raw = await req.json().catch(() => null)
  const parsed = CreateTenantBody.safeParse(raw)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid body', issues: parsed.error.issues }, { status: 400 })
  }

  try {
    const tenant = tenantService.createTenant({
      name: parsed.data.name,
      ownerId: parsed.data.ownerId,
      slug: parsed.data.slug,
    })
    return NextResponse.json({ tenant }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    const status =
      err instanceof TenantServiceError && err.code === 'TENANT_ALREADY_EXISTS'
        ? 409
        : err instanceof TenantServiceError && err.code === 'TENANT_INVALID_INPUT'
          ? 400
          : 500
    return NextResponse.json({ error: message }, { status })
  }
}
