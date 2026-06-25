/**
 * GET /api/profiles — list all profiles
 * POST /api/profiles — create profile
 */
import { NextResponse } from 'next/server'

import { listProfiles, createProfile } from '@/server/profile-service'

export async function GET() {
  try {
    const profiles = await listProfiles()
    return NextResponse.json(profiles.map(p => ({ id: p.id, name: p.name, isActive: p.isActive })))
  } catch (err) {
    console.warn('[api/profiles] list failed', err)
    return NextResponse.json({ error: 'Failed to list profiles' }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const profile = await createProfile({
      name: body.name,
      description: body.description,
      config: body.config,
      isActive: body.isActive,
    })
    return NextResponse.json(profile, { status: 201 })
  } catch (err: any) {
    console.warn('[api/profiles] create failed', err)
    return NextResponse.json({ error: err.message || 'Failed to create profile' }, { status: 400 })
  }
}
