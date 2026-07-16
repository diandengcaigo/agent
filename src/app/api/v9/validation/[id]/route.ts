import { NextResponse } from 'next/server'

import { getCustomerValidationSnapshot } from '@/server/v9/customer-validation'

import {
  handleValidationRouteError,
  parseValidationQueryFromRequest,
  requireValidationEnabled,
  resolveValidationScopeFromRequest,
} from '../_shared'

interface RouteContext {
  params: Promise<{ id: string }>
}

export async function GET(request: Request, ctx: RouteContext) {
  try {
    const query = parseValidationQueryFromRequest(request)
    const disabled = requireValidationEnabled({
      v8Commercialization: query.v8Commercialization ?? null,
      v8Federation: query.v8Federation ?? null,
      v9CustomerValidation: query.v9CustomerValidation ?? null,
    })
    if (disabled) return disabled

    const { id } = await ctx.params
    const scopeResolution = resolveValidationScopeFromRequest(request)
    if (scopeResolution.error || !scopeResolution.scope) {
      return scopeResolution.error ?? NextResponse.json({ error: 'Invalid validation scope' }, { status: 400 })
    }

    const snapshot = await getCustomerValidationSnapshot(scopeResolution.scope, {
      ...query,
      validationRecordId: id,
    })
    if (!snapshot.selectedValidationRecord || snapshot.selectedValidationRecord.id !== id) {
      return NextResponse.json({ error: 'Validation record not found' }, { status: 404 })
    }

    return NextResponse.json({
      validationRecord: snapshot.selectedValidationRecord,
      partnerFeedback: snapshot.selectedPartnerFeedback,
      adoptionSignal: snapshot.selectedAdoptionSignal,
      evidenceReview: snapshot.selectedEvidenceReview,
      operation: snapshot.selectedOperation,
      summary: snapshot.summary,
    })
  } catch (error) {
    return handleValidationRouteError(error)
  }
}
