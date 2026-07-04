import { NextResponse } from 'next/server'

import { getKeycloakOryPolisSummary } from '@/server/keycloak-ory-polis-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(getKeycloakOryPolisSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
