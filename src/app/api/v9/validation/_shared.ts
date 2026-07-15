import { NextResponse } from 'next/server'
import { z } from 'zod'

import { getV8FeatureFlags } from '@/config/v8-features'
import { getV9FeatureFlags } from '@/config/v9-features'
import { resolveCustomerValidationGateState, type CustomerValidationGateOverrides } from '@/server/v9/customer-validation'

const ValidationRole = z.enum(['viewer', 'member', 'admin', 'owner'])

const ValidationScopeSchema = z.object({
  organizationId: z.string().min(1),
  role: ValidationRole.default('member'),
})

const ValidationQuerySchema = z.object({
  query: z.string().trim().max(256).optional(),
  projectId: z.string().trim().max(128).optional(),
  partnerId: z.string().trim().max(128).optional(),
  validationRecordId: z.string().trim().max(128).optional(),
  feedbackId: z.string().trim().max(128).optional(),
  signalId: z.string().trim().max(128).optional(),
  v8Commercialization: z.string().trim().max(16).optional(),
  v8Federation: z.string().trim().max(16).optional(),
  v9CustomerValidation: z.string().trim().max(16).optional(),
})

export interface ValidationScopeResolution {
  scope: ValidationScopeValue | null
  error: NextResponse | null
}

export function resolveValidationScopeFromRequest(request: Request): ValidationScopeResolution {
  const url = new URL(request.url)
  return resolveValidationScopeFromParts({
    headerOrganizationId: request.headers.get('x-org-id'),
    queryOrganizationId: url.searchParams.get('orgId'),
    headerRole: request.headers.get('x-org-role'),
    queryRole: url.searchParams.get('role'),
  })
}

export function resolveValidationScopeFromParts(input: {
  headerOrganizationId?: string | null
  queryOrganizationId?: string | null
  headerRole?: string | null
  queryRole?: string | null
}): ValidationScopeResolution {
  const headerOrganizationId = normalizeScopeValue(input.headerOrganizationId)
  const queryOrganizationId = normalizeScopeValue(input.queryOrganizationId)
  if (headerOrganizationId && queryOrganizationId && headerOrganizationId !== queryOrganizationId) {
    return { scope: null, error: NextResponse.json({ error: 'Organization scope mismatch' }, { status: 403 }) }
  }

  const headerRole = normalizeScopeValue(input.headerRole)
  const queryRole = normalizeScopeValue(input.queryRole)
  if (headerRole && queryRole && headerRole !== queryRole) {
    return { scope: null, error: NextResponse.json({ error: 'Role scope mismatch' }, { status: 403 }) }
  }

  const parsed = ValidationScopeSchema.safeParse({
    organizationId: headerOrganizationId ?? queryOrganizationId ?? 'local-user',
    role: headerRole ?? queryRole ?? 'member',
  })
  if (!parsed.success) {
    return {
      scope: null,
      error: NextResponse.json({ error: 'Invalid validation scope', issues: parsed.error.issues }, { status: 400 }),
    }
  }

  return { scope: parsed.data, error: null }
}

export function parseValidationQueryFromRequest(request: Request) {
  const url = new URL(request.url)
  return ValidationQuerySchema.parse({
    query: url.searchParams.get('q') ?? undefined,
    projectId: url.searchParams.get('projectId') ?? undefined,
    partnerId: url.searchParams.get('partnerId') ?? undefined,
    validationRecordId: url.searchParams.get('validationRecordId') ?? undefined,
    feedbackId: url.searchParams.get('feedbackId') ?? undefined,
    signalId: url.searchParams.get('signalId') ?? undefined,
    v8Commercialization: url.searchParams.get('v8Commercialization') ?? undefined,
    v8Federation: url.searchParams.get('v8Federation') ?? undefined,
    v9CustomerValidation: url.searchParams.get('v9CustomerValidation') ?? undefined,
  })
}

export function requireValidationEnabled(overrides?: CustomerValidationGateOverrides) {
  const gate = resolveCustomerValidationGateState(getV8FeatureFlags(), getV9FeatureFlags(), overrides)
  if (!gate.v8CommercializationEnabled || !gate.v8FederationEnabled || !gate.v9CustomerValidationEnabled) {
    return NextResponse.json({ error: 'Customer validation projection is disabled' }, { status: 404 })
  }
  return null
}

export function handleValidationRouteError(error: unknown) {
  if (error instanceof z.ZodError) {
    return NextResponse.json({ error: 'Invalid validation request', issues: error.issues }, { status: 400 })
  }
  return NextResponse.json({ error: 'Customer validation projection failed' }, { status: 500 })
}

export type ValidationRoleValue = z.infer<typeof ValidationRole>
export type ValidationScopeValue = z.infer<typeof ValidationScopeSchema>

function normalizeScopeValue(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}
