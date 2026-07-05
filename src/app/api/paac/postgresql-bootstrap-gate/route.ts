import { NextResponse } from 'next/server'

import { getPaacPostgresqlBootstrapGateSummary } from '@/server/paac-postgresql-bootstrap-gate'

export async function GET() {
  return NextResponse.json(getPaacPostgresqlBootstrapGateSummary())
}
