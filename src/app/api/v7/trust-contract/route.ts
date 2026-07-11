import { NextResponse } from 'next/server'

import { loadTrustContractSnapshot } from '@/server/trust-contract-service'

export async function GET() {
  try {
    const snapshot = await loadTrustContractSnapshot()
    return NextResponse.json(snapshot)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
