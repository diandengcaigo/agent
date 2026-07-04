import { NextResponse } from 'next/server'

import { getKeycloakOryPolisGateSummary } from '@/server/keycloak-ory-polis-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getKeycloakOryPolisGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
