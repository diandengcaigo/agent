import { NextResponse } from 'next/server'

import { getCustomerValidationSnapshot } from '@/server/v9/customer-validation'

import {
  handleValidationRouteError,
  parseValidationQueryFromRequest,
  requireValidationEnabled,
  resolveValidationScopeFromRequest,
} from './_shared'

export async function GET(request: Request) {
  try {
    const query = parseValidationQueryFromRequest(request)
    const disabled = requireValidationEnabled({
      v8Commercialization: query.v8Commercialization ?? null,
      v8Federation: query.v8Federation ?? null,
      v9CustomerValidation: query.v9CustomerValidation ?? null,
    })
    if (disabled) return disabled

    const scopeResolution = resolveValidationScopeFromRequest(request)
    if (scopeResolution.error || !scopeResolution.scope) {
      return scopeResolution.error ?? NextResponse.json({ error: 'Invalid validation scope' }, { status: 400 })
    }

    const snapshot = await getCustomerValidationSnapshot(scopeResolution.scope, query)
    return NextResponse.json(snapshot)
  } catch (error) {
    return handleValidationRouteError(error)
  }
}
