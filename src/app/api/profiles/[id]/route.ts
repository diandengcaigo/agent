/**
 * POST /api/profiles/[id]/activate
 */
import { NextResponse } from 'next/server'

import { ProfileServiceError, activateProfile } from '@/server/profile-service'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  try {
    const profile = await activateProfile(id)
    return NextResponse.json(profile)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    console.warn('[api/profiles/activate] failed', message)
    const status = err instanceof ProfileServiceError && err.code === 'PROFILE_NOT_FOUND' ? 404 : 500
    return NextResponse.json(
      { error: status === 404 ? message : 'Failed to activate profile' },
      { status },
    )
  }
}
