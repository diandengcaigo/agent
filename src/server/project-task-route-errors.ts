import { NextResponse } from 'next/server'

import type { ApiErrorCode } from '@/shared/roadmap-domain-contracts'

export function taskRouteError(
  code: ApiErrorCode,
  message: string,
  status: number,
  details?: Record<string, unknown>,
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        retryable: code === 'RETRYABLE_FAILURE',
        ...(details ? { details } : {}),
      },
    },
    { status },
  )
}
