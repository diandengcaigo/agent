import { NextResponse } from 'next/server'

import { getPaacK8sRolloutExpansionSummary } from '@/server/paac-k8s-rollout-expansion'

export async function GET(): Promise<Response> {
  try {
    return NextResponse.json(await getPaacK8sRolloutExpansionSummary())
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    )
  }
}
