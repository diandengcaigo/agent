import { NextResponse } from 'next/server'

import { listCompliancePolicyPacks } from '@/server/v8/compliance'

import { requireComplianceEnabled } from '../_shared'

export async function GET() {
  const disabled = requireComplianceEnabled()
  if (disabled) return disabled

  return NextResponse.json({ policyPacks: listCompliancePolicyPacks() })
}
