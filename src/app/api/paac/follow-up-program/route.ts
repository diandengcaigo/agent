import { NextResponse } from 'next/server'

import { getPaacFollowUpProgram } from '@/server/paac-follow-up-program'

export async function GET() {
  return NextResponse.json(getPaacFollowUpProgram())
}
