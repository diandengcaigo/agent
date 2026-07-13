import { z } from 'zod'
import { NextResponse } from 'next/server'

import { isCommercializationEnabled, isCommercializationWritesEnabled } from '@/server/v8/commercialization'

export const CommercializationRole = z.enum(['viewer', 'member', 'admin', 'owner'])

export const CommercializationScopeSchema = z.object({
  organizationId: z.string().min(1),
  projectId: z.string().min(1),
  role: CommercializationRole.default('member'),
})

export const CommercializationSettlementCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  role: CommercializationRole.default('member').optional(),
  meshRouteId: z.string().min(1).nullable().optional(),
  partnerName: z.string().min(1).max(128),
  usageWindowStartAt: z.number().int().nonnegative(),
  usageWindowEndAt: z.number().int().nonnegative(),
  usageUnits: z.number().nonnegative(),
  currency: z.string().min(3).max(8).default('USD'),
  amountMicros: z.number().int().nonnegative(),
  invoiceNumber: z.string().max(64).nullable().optional(),
  evidenceRef: z.string().max(512).nullable().optional(),
  status: z.enum(['draft', 'issued', 'pending', 'settled', 'disputed']).optional(),
  disputedAt: z.number().int().nonnegative().nullable().optional(),
  settledAt: z.number().int().nonnegative().nullable().optional(),
})

export const CommercializationSettlementPatchSchema = z.object({
  organizationId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  role: CommercializationRole.default('member').optional(),
  id: z.string().min(1),
  meshRouteId: z.string().min(1).nullable().optional(),
  partnerName: z.string().min(1).max(128).optional(),
  usageWindowStartAt: z.number().int().nonnegative().optional(),
  usageWindowEndAt: z.number().int().nonnegative().optional(),
  usageUnits: z.number().nonnegative().optional(),
  currency: z.string().min(3).max(8).optional(),
  amountMicros: z.number().int().nonnegative().optional(),
  invoiceNumber: z.string().max(64).nullable().optional(),
  evidenceRef: z.string().max(512).nullable().optional(),
  status: z.enum(['draft', 'issued', 'pending', 'settled', 'disputed']).optional(),
  disputedAt: z.number().int().nonnegative().nullable().optional(),
  settledAt: z.number().int().nonnegative().nullable().optional(),
})

export const CommercializationBudgetCreateSchema = z.object({
  organizationId: z.string().min(1).optional(),
  projectId: z.string().min(1),
  role: CommercializationRole.default('member').optional(),
  name: z.string().min(1).max(128),
  limitMicros: z.number().int().positive(),
  period: z.enum(['daily', 'weekly', 'monthly', 'quarterly']),
  alertThreshold: z.number().min(0).max(100).optional(),
  enabled: z.boolean().optional(),
})

export const CommercializationBudgetPatchSchema = z.object({
  organizationId: z.string().min(1).optional(),
  projectId: z.string().min(1).optional(),
  role: CommercializationRole.default('member').optional(),
  id: z.string().min(1),
  name: z.string().min(1).max(128).optional(),
  limitMicros: z.number().int().positive().optional(),
  period: z.enum(['daily', 'weekly', 'monthly', 'quarterly']).optional(),
  alertThreshold: z.number().min(0).max(100).optional(),
  enabled: z.boolean().optional(),
})

export function parseCommercializationScopeFromRequest(request: Request) {
  const url = new URL(request.url)
  return CommercializationScopeSchema.parse({
    organizationId: request.headers.get('x-org-id') ?? url.searchParams.get('orgId') ?? 'local-user',
    projectId: request.headers.get('x-project-id') ?? url.searchParams.get('projectId') ?? '',
    role: request.headers.get('x-org-role') ?? url.searchParams.get('role') ?? 'member',
  })
}

export function requireCommercializationEnabled() {
  if (!isCommercializationEnabled()) {
    return NextResponse.json({ error: 'Commercialization capability is disabled' }, { status: 404 })
  }
  return null
}

export function requireCommercializationWritesEnabled() {
  if (!isCommercializationEnabled()) {
    return NextResponse.json({ error: 'Commercialization capability is disabled' }, { status: 404 })
  }
  if (!isCommercializationWritesEnabled()) {
    return NextResponse.json({ error: 'Commercialization writes are disabled' }, { status: 404 })
  }
  return null
}
