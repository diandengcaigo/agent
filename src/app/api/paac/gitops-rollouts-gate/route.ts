import { NextResponse } from 'next/server'

import { getGitOpsRolloutsGateSummary } from '@/server/gitops-rollouts-gate'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getGitOpsRolloutsGateSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
