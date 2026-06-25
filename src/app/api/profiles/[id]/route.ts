/**
 * POST /api/profiles/[id]/activate
 */
import { NextResponse } from 'next/server'

import { activateProfile } from '@/server/profile-service'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const profile = await activateProfile(id)
    return NextResponse.json(profile)
  } catch (err) {
    console.warn('[api/profiles/activate] failed', err)
    return NextResponse.json({ error: 'Failed to activate profile' }, { status: 500 })
  }
}
