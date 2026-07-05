import { NextResponse } from 'next/server'

import { getGitOpsRolloutsSummary } from '@/server/gitops-rollouts-summary'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getGitOpsRolloutsSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
